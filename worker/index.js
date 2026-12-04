import { awardCategories, awardQuestions } from "../public/awards-data.js";

const participants = [
  ["keegan", "Keegan Kriel", "Keegan", "Host", "/images/Keegan.jpg", "gold", "Goated_Vid.mp4"],
  ["noelle", "Noelle Steenkamp", "Noelle", "Co-host", "/images/Noelle.png", "coral", "Noelle_Vid.mp4"],
  ["edward", "Edward Roode", "Edward", "Nominee", "/images/Eddie.png", "sage", "Eddie_Vid.mp4"],
  ["ruan", "Ruan Burger", "Ruan", "Nominee", "/images/Ruan.jpg", "cream", "Ruan_Vid.mp4"],
  ["janru", "Janru Brand", "Janru", "Nominee", "/images/Janru.jpg", "blue", "Janru_Vid.mp4"],
  ["luhan", "Luhan-dre Botha", "Luhan", "Nominee", "/images/Luhan.jpeg", "plum", ""],
  ["tiaan", "Tiaan Fourie", "Tiaan", "Nominee", "/images/Tiaan.jpg", "rose", ""],
];

const json = (data, status = 200, extraHeaders = {}) => new Response(JSON.stringify(data), {
  status,
  headers: { "Content-Type": "application/json; charset=utf-8", ...extraHeaders },
});
const publicParticipant = (row) => ({
  id: row.id, name: row.name, shortName: row.short_name, role: row.role,
  photo: row.photo, accent: row.accent, video: row.video || "",
});
const publicQuestion = (row) => ({
  id: row.id, mainCategoryId: row.main_category_id, mainCategory: row.main_category,
  subcategory: row.subcategory, prompt: row.prompt, kicker: row.kicker, weight: row.weight,
});

async function seedIfEmpty(db) {
  const existing = await db.prepare("SELECT COUNT(*) AS count FROM participants").first();
  if (Number(existing?.count || 0) > 0) return;
  const statements = [];
  for (const p of participants) {
    statements.push(db.prepare(
      "INSERT OR IGNORE INTO participants (id,name,short_name,role,photo,accent,video) VALUES (?,?,?,?,?,?,?)"
    ).bind(...p));
  }
  for (const q of awardQuestions) {
    statements.push(db.prepare(
      "INSERT OR IGNORE INTO questions (id,main_category_id,main_category,subcategory,prompt,kicker,weight) VALUES (?,?,?,?,?,?,?)"
    ).bind(q.id, q.mainCategoryId, q.mainCategory, q.subcategory, q.prompt, q.kicker, q.weight ?? 1));
  }
  await db.batch(statements);
}

async function getParticipant(db, id) {
  return db.prepare("SELECT * FROM participants WHERE id = ?").bind(id).first();
}
async function getQuestion(db, id) {
  return db.prepare("SELECT * FROM questions WHERE id = ?").bind(id).first();
}
async function calculateResults(db) {
  const [peopleRows, questionRows, voteRows] = await Promise.all([
    db.prepare("SELECT * FROM participants").all(),
    db.prepare("SELECT * FROM questions ORDER BY rowid").all(),
    db.prepare("SELECT question_id AS questionId, candidate_id AS candidateId, COUNT(*) AS votes FROM votes GROUP BY question_id,candidate_id").all(),
  ]);
  const people = (peopleRows.results || []).map(publicParticipant);
  const questions = (questionRows.results || []).map(publicQuestion);
  const countMap = new Map((voteRows.results || []).map((r) => [`${r.questionId}:${r.candidateId}`, Number(r.votes)]));
  const count = (questionId, candidateId) => countMap.get(`${questionId}:${candidateId}`) || 0;
  const withSharedRanks = (rows) => {
    let previousScore = null;
    let previousRank = 0;
    return rows.map((row, index) => {
      const rank = index > 0 && row.score === previousScore ? previousRank : index + 1;
      previousScore = row.score;
      previousRank = rank;
      return { ...row, rank };
    });
  };
  const categories = awardCategories.map((category) => {
    const categoryQuestions = questions.filter((q) => q.mainCategoryId === category.id);
    const ranked = withSharedRanks(people.map((person) => ({
      participant: person,
      score: Math.round(categoryQuestions.reduce((sum, q) => sum + count(q.id, person.id) * Number(q.weight || 1), 0) * 10) / 10,
    })).sort((a, b) => b.score - a.score || a.participant.name.localeCompare(b.participant.name)));
    const podium = ranked.filter((row) => row.rank <= 3);
    return { ...category, questions: categoryQuestions, podium };
  });

  // Elke deelnemer wat 'n subkategorie wen, kry een oorwinning.
  // By 'n gelykopuitslag kry al die gedeelde wenners krediet.
  const categoryWins = new Map(people.map((person) => [person.id, 0]));
  categories.forEach((category) => {
    category.podium.filter((row) => row.rank === 1).forEach((row) => {
      categoryWins.set(row.participant.id, (categoryWins.get(row.participant.id) || 0) + 1);
    });
  });
  const overall = withSharedRanks(people.map((person) => {
    const wins = categoryWins.get(person.id) || 0;
    const totalPoints = Math.round(questions.reduce(
      (sum, question) => sum + count(question.id, person.id) * Number(question.weight || 1), 0
    ) * 10) / 10;
    return {
      participant: person,
      score: wins,
      totalPoints,
      scoreLabel: `${totalPoints} totale punte oor al ${questions.length} vrae`,
    };
  }).sort((a, b) => b.score - a.score || a.participant.name.localeCompare(b.participant.name)));
  return { categories, overall, questions, participants: people };
}

function corsHeaders(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowed = (env.ALLOWED_ORIGINS || "https://steenkamnoelle638-source.github.io,http://localhost:3000,http://127.0.0.1:3000")
    .split(",").map((x) => x.trim()).filter(Boolean);
  if (!origin || !allowed.includes(origin)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,x-admin-token",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

export default {
  async fetch(request, env) {
    const headers = corsHeaders(request, env);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (!env.DB) return json({ error: "Die D1-databasis is nie aan die Worker gekoppel nie." }, 500, headers);

    try {
      await seedIfEmpty(env.DB);
      const url = new URL(request.url);
      const path = url.pathname.replace(/\/+$/, "") || "/";
      if (request.method === "GET" && path === "/api/health") {
        return json({ status: "ok", stack: "cloudflare-workers-d1", database: "connected" }, 200, headers);
      }
      if (request.method === "GET" && path === "/api/bootstrap") {
        const [people, questions, votes] = await Promise.all([
          env.DB.prepare("SELECT * FROM participants ORDER BY rowid").all(),
          env.DB.prepare("SELECT * FROM questions ORDER BY rowid").all(),
          env.DB.prepare("SELECT voter_id AS voterId, question_id AS questionId, candidate_id AS candidateId FROM votes").all(),
        ]);
        return json({
          participants: (people.results || []).map(publicParticipant),
          categories: awardCategories,
          questions: (questions.results || []).map(publicQuestion),
          votes: votes.results || [],
        }, 200, headers);
      }
      const voteMatch = path.match(/^\/api\/votes\/([^/]+)$/);
      if (request.method === "GET" && voteMatch) {
        const voterId = decodeURIComponent(voteMatch[1]);
        if (!(await getParticipant(env.DB, voterId))) return json({ error: "Voter not found" }, 404, headers);
        const saved = await env.DB.prepare("SELECT question_id AS questionId, candidate_id AS candidateId FROM votes WHERE voter_id = ?")
          .bind(voterId).all();
        return json(saved.results || [], 200, headers);
      }
      if (request.method === "POST" && path === "/api/votes") {
        const body = await request.json();
        const { voterId, questionId, candidateId } = body || {};
        const [voter, question, candidate] = await Promise.all([
          getParticipant(env.DB, voterId), getQuestion(env.DB, questionId), getParticipant(env.DB, candidateId),
        ]);
        if (!voter || !question || !candidate) return json({ error: "Invalid voter, question or candidate" }, 400, headers);
        if (voterId === candidateId) return json({ error: "Self-voting is not allowed" }, 400, headers);
        await env.DB.prepare(
          "INSERT INTO votes (voter_id,question_id,candidate_id,created_at,updated_at) VALUES (?,?,?,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP) ON CONFLICT(voter_id,question_id) DO UPDATE SET candidate_id=excluded.candidate_id,updated_at=CURRENT_TIMESTAMP"
        ).bind(voterId, questionId, candidateId).run();
        return json({ ok: true, voterId, questionId, candidateId }, 200, headers);
      }
      if (request.method === "POST" && path === "/api/admin/login") {
        const body = await request.json();
        if (!env.ADMIN_PASSWORD) return json({ error: "ADMIN_PASSWORD is nog nie as 'n Cloudflare secret gestel nie." }, 503, headers);
        if (String(body?.password || "") !== env.ADMIN_PASSWORD) return json({ error: "Invalid admin password" }, 401, headers);
        const token = crypto.randomUUID();
        await env.DB.prepare("INSERT INTO admin_sessions (token) VALUES (?)").bind(token).run();
        return json({ ok: true, token }, 200, headers);
      }
      if (request.method === "GET" && path === "/api/results") {
        const token = request.headers.get("x-admin-token");
        const valid = token && await env.DB.prepare("SELECT token FROM admin_sessions WHERE token = ?").bind(token).first();
        if (!valid) return json({ error: "Admin login required" }, 401, headers);
        return json(await calculateResults(env.DB), 200, headers);
      }
      if (request.method === "GET" && path === "/api/rankings") {
        const result = await calculateResults(env.DB);
        const rows = await env.DB.prepare("SELECT question_id AS questionId,candidate_id AS candidateId,COUNT(*) AS votes FROM votes GROUP BY question_id,candidate_id").all();
        const counts = new Map((rows.results || []).map((r) => [`${r.questionId}:${r.candidateId}`, Number(r.votes)]));
        return json({
          ...result,
          questionRankings: result.questions.map((question) => ({
            question,
            rankings: (() => {
              const rows = result.participants.map((participant) => ({
                participant, votes: counts.get(`${question.id}:${participant.id}`) || 0,
              })).sort((a, b) => b.votes - a.votes || a.participant.name.localeCompare(b.participant.name));
              let previousVotes = null;
              let previousRank = 0;
              return rows.map((row, index) => {
                const rank = index > 0 && row.votes === previousVotes ? previousRank : index + 1;
                previousVotes = row.votes;
                previousRank = rank;
                return { ...row, rank };
              });
            })(),
          })),
        }, 200, headers);
      }
      return json({ error: "Not found" }, 404, headers);
    } catch (error) {
      console.error("Winkie Oscars API error:", error);
      return json({ error: "Die databasis kon nie die versoek verwerk nie." }, 500, headers);
    }
  },
};
