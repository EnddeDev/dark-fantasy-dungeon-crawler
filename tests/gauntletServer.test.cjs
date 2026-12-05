const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync, spawn } = require("node:child_process");

/**
 * Интеграция режима «Пять минут»: настоящий сервер и SQLite во временной папке.
 * SUMRAK_GAUNTLET_SCALE=0.01 сокращает этапы: прокачка 4,2 с, запасная минута 0,6 с.
 */
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "sumrak-gauntlet-"));
const PORT = 8990 + Math.floor(Math.random() * 90);
const BASE = `http://127.0.0.1:${PORT}/api`;
let server;

async function api(method, route, token, body) {
  const res = await fetch(BASE + route, {
    method,
    headers: {
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, data: text ? JSON.parse(text) : {} };
}

async function account(login) {
  const reg = await api("POST", "/auth/register", null, { login, password: "secret123" });
  assert.equal(reg.status, 200, JSON.stringify(reg.data));
  return { token: reg.data.token, id: reg.data.profile.id };
}

const gear = (uid) => ({ uid, baseId: "sword", level: 1, wear: "worn", rarity: "common", identified: true, statRolls: { hp: 10, armor: 0 } });

async function waitFor(token, id, stage, timeout = 8000) {
  const end = Date.now() + timeout;
  let view;
  while (Date.now() < end) {
    view = (await api("GET", `/gauntlets/${id}`, token)).data;
    if (view.stage === stage) return view;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error(`этап ${stage} не наступил, сейчас ${view?.stage}`);
}

before(async () => {
  execFileSync(process.execPath, ["scripts/build-server.mjs"], { stdio: "ignore" });
  server = spawn(process.execPath, ["server/.build/server.mjs"], {
    env: { ...process.env, PORT: String(PORT), DB_FILE: path.join(temp, "test.db"), SUMRAK_GAUNTLET_SCALE: "0.01" },
    stdio: "ignore",
  });
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(`${BASE}/health`)).ok) return;
    } catch {
      /* сервер ещё поднимается */
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("сервер не поднялся");
});

after(() => {
  server?.kill("SIGKILL");
  fs.rmSync(temp, { recursive: true, force: true });
});

test("режим: вызов, принятие, герой с нуля и скрытые данные соперника", async () => {
  const a = await account("gx_alpha");
  const b = await account("gx_bravo");
  const meB = await api("GET", "/me", b.token);
  const playerB = meB.data.profile.player;
  playerB.armory = [...(playerB.armory ?? []), gear("b_secret")];
  await api("PUT", "/me", b.token, { player: playerB, unlockedFloor: 1, bestFloor: 1 });

  const invite = await api("POST", "/gauntlets", a.token, { opponent: b.id });
  assert.equal(invite.status, 200, JSON.stringify(invite.data));
  const id = invite.data.id;

  const incoming = await api("GET", "/gauntlets", b.token);
  assert.equal(incoming.data.gauntlets.find((g) => g.id === id).status, "pending");

  const accepted = await api("POST", `/gauntlets/${id}/accept`, b.token);
  assert.equal(accepted.status, 200, JSON.stringify(accepted.data));
  assert.equal(accepted.data.status, "active");
  assert.equal(accepted.data.stage, "prep");
  assert.equal(accepted.data.you.hero.level, 1, "герой начинает с первого уровня");
  assert.equal(accepted.data.you.hero.armory.some((g) => g.uid === "b_secret"), false, "снаряжение основного аккаунта в режим не попадает");

  const viewA = (await api("GET", `/gauntlets/${id}`, a.token)).data;
  const opp = JSON.stringify(viewA.opponent);
  assert.equal(viewA.opponent.name, playerB.name, "имя соперника видно");
  assert.equal(opp.includes("b_secret"), false, "снаряжение соперника не видно до дуэли");
  assert.equal(viewA.opponent.reveal, null, "данных о сопернике до дуэли нет");
  assert.equal(viewA.opponent.hero, undefined);

  const profile = await api("GET", `/players/${b.id}/profile`, a.token);
  assert.equal(profile.status, 403, "профиль соперника в режиме скрыт");
});

test("режим: рынок, обмен и обычная дуэль закрыты для участника", async () => {
  const a = await account("gx_charlie");
  const b = await account("gx_delta");
  const invite = await api("POST", "/gauntlets", a.token, { opponent: b.id });
  await api("POST", `/gauntlets/${invite.data.id}/accept`, b.token);

  const market = await api("POST", "/market", a.token, { item: {}, price: 10 });
  assert.equal(market.status, 403);
  assert.match(market.data.error, /Пять минут/);
  const trade = await api("POST", "/trades", a.token, { to: b.id, offer: [], request: [], message: "" });
  assert.equal(trade.status, 403);
  const duel = await api("POST", "/duels", a.token, { opponent: b.id });
  assert.equal(duel.status, 403);

  const readMarket = await api("GET", "/market", a.token);
  assert.equal(readMarket.status, 200, "смотреть рынок можно");
});

test("режим: занятые игроки не получают второй вызов", async () => {
  const a = await account("gx_echo");
  const b = await account("gx_foxtrot");
  const c = await account("gx_golf");
  const invite = await api("POST", "/gauntlets", a.token, { opponent: b.id });
  await api("POST", `/gauntlets/${invite.data.id}/accept`, b.token);
  const again = await api("POST", "/gauntlets", c.token, { opponent: b.id });
  assert.equal(again.status, 409);
  const self = await api("POST", "/gauntlets", a.token, { opponent: a.id });
  assert.equal(self.status, 400);
});

test("режим: отклонение и отзыв вызова не запускают режим", async () => {
  const a = await account("gx_hotel");
  const b = await account("gx_india");
  const invite = await api("POST", "/gauntlets", a.token, { opponent: b.id });
  const declined = await api("POST", `/gauntlets/${invite.data.id}/decline`, b.token);
  assert.equal(declined.status, 200);
  const view = (await api("GET", `/gauntlets/${invite.data.id}`, a.token)).data;
  assert.equal(view.status, "declined");
  const cancelled = await api("POST", "/gauntlets", a.token, { opponent: b.id });
  const cancel = await api("POST", `/gauntlets/${cancelled.data.id}/cancel`, b.token);
  assert.equal(cancel.status, 403, "отозвать вызов может только автор");
  const own = await api("POST", `/gauntlets/${cancelled.data.id}/cancel`, a.token);
  assert.equal(own.status, 200);
});

test("режим: «Готов» закрывает героя, без подтверждения дуэль начинается сама, призы и раскрытие после дуэли", async () => {
  const a = await account("gx_juliet");
  const b = await account("gx_kilo");
  const invite = await api("POST", "/gauntlets", a.token, { opponent: b.id });
  const id = invite.data.id;
  await api("POST", `/gauntlets/${id}/accept`, b.token);

  const prep = await waitFor(a.token, id, "reserve");
  const readyTooEarly = await api("PUT", `/gauntlets/${id}/hero`, a.token, { player: prep.you.hero });
  assert.equal(readyTooEarly.status, 200, "в запасной минуте до «Готов» герой меняется");

  const confirmed = await api("POST", `/gauntlets/${id}/ready`, a.token);
  assert.equal(confirmed.status, 200, JSON.stringify(confirmed.data));
  assert.equal(confirmed.data.ready, true);
  assert.equal(confirmed.data.canEdit, false);
  const locked = await api("PUT", `/gauntlets/${id}/hero`, a.token, { player: prep.you.hero });
  assert.equal(locked.status, 409, "после «Готов» купить или поменять ничего нельзя");

  const duelStarted = await waitFor(a.token, id, "duel");
  assert.ok(duelStarted.duel, "дуэль создана");
  assert.equal(duelStarted.opponent.reveal, null, "во время дуэли данных о сопернике нет");

  /* Ход у того, чей сейчас: он сдаётся, побеждает соперник. */
  const surrenderToken = duelStarted.duel.turn === "a" ? a.token : b.token;
  const surrendered = await api("POST", `/gauntlets/${id}/action`, surrenderToken, { action: { type: "flee" } });
  assert.equal(surrendered.status, 200, JSON.stringify(surrendered.data));

  const after = await waitFor(a.token, id, "prep");
  assert.equal(after.duelIndex, 1);
  const winnerSide = after.wins.a > 0 ? "a" : "b";
  assert.equal(after.wins.a + after.wins.b, 1, "одна победа в первой дуэли");
  assert.equal(after.prizes.a + after.prizes.b, 500, "приз первой дуэли — 500");
  assert.ok(after.opponent.reveal, "после дуэли соперник виден: снаряжение и таланты");
  assert.equal(typeof after.opponent.reveal.name, "string");
  assert.ok("equip" in after.opponent.reveal);
  assert.ok("skillRanks" in after.opponent.reveal);

  const winnerToken = winnerSide === "a" ? a.token : b.token;
  const winnerView = (await api("GET", `/gauntlets/${id}`, winnerToken)).data;
  assert.equal(winnerView.you.hero.gold, 220 + 500, "золото приза — герою в режиме");
  assert.ok(winnerView.you.hero.hp > 0, "герой жив и готов к следующей прокачке");
  const loserToken = winnerSide === "a" ? b.token : a.token;
  const loserView = (await api("GET", `/gauntlets/${id}`, loserToken)).data;
  assert.equal(loserView.you.hero.gold, 220, "проигравший приза не получает");
  assert.equal(loserView.opponent.reveal.name, winnerView.you.hero.name, "у проигравшего видно соперника после дуэли");
});

test("режим: три дуэли подряд, призы 500 и 1000, решающая дуэль решает режим, рынок снова открыт", async () => {
  const a = await account("gx_lima");
  const b = await account("gx_mike");
  const invite = await api("POST", "/gauntlets", a.token, { opponent: b.id });
  const id = invite.data.id;
  await api("POST", `/gauntlets/${id}/accept`, b.token);

  const winners = [];
  for (let round = 0; round < 3; round++) {
    const prep = await waitFor(a.token, id, "reserve");
    assert.equal(prep.duelIndex, round);
    const duel = await waitFor(a.token, id, "duel");
    const mover = duel.duel.turn;
    /* Побеждает тот, кто не сдаётся: сдаётся ход-владелец. */
    const token = mover === "a" ? a.token : b.token;
    const res = await api("POST", `/gauntlets/${id}/action`, token, { action: { type: "flee" } });
    assert.equal(res.status, 200, JSON.stringify(res.data));
    winners.push(mover === "a" ? "b" : "a");
  }

  const done = (await api("GET", `/gauntlets/${id}`, a.token)).data;
  assert.equal(done.status, "finished");
  assert.equal(done.stage, "done");
  assert.equal(done.winner, winners[2], "победитель последней дуэли выигрывает режим");
  const first = winners[0];
  const second = winners[1];
  const expected = { a: 0, b: 0 };
  expected[first] += 500;
  expected[second] += 1000;
  assert.deepEqual(done.prizes, expected, "призы: 500 за первую, 1000 за вторую");

  const market = await api("POST", "/market", a.token, { item: {}, price: 10 });
  assert.notEqual(market.status, 403, "после окончания режима рынок снова открыт");
});

test("сдача режима: игрок проигрывает сразу на прокачке, соперник побеждает, дальше действия закрыты", async () => {
  const a = await account("gx_quit_a");
  const b = await account("gx_quit_b");
  const invite = await api("POST", "/gauntlets", a.token, { opponent: b.id });
  const id = invite.data.id;
  await api("POST", `/gauntlets/${id}/accept`, b.token);

  const notMine = await api("POST", `/gauntlets/${id}/forfeit`, null, undefined);
  assert.equal(notMine.status, 401, "без входа сдаться нельзя");

  const quit = await api("POST", `/gauntlets/${id}/forfeit`, a.token);
  assert.equal(quit.status, 200, JSON.stringify(quit.data));
  assert.equal(quit.data.status, "finished");
  assert.equal(quit.data.winner, "b", "сдавшийся проигрывает, побеждает соперник");

  const viewB = (await api("GET", `/gauntlets/${id}`, b.token)).data;
  assert.equal(viewB.winner, viewB.yourSide, "у соперника режим засчитан как победа");

  const again = await api("POST", `/gauntlets/${id}/forfeit`, a.token);
  assert.equal(again.status, 409, "повторно сдаться нельзя");
  const save = await api("PUT", `/gauntlets/${id}/hero`, a.token, { player: quit.data.you.hero });
  assert.equal(save.status, 409, "после сдачи героя не меняют");

  const market = await api("POST", "/market", a.token, { item: {}, price: 10 });
  assert.notEqual(market.status, 403, "после сдачи рынок снова открыт");
});

test("сдача режима во время дуэли: дуэль отдаётся сопернику, арена закрыта", async () => {
  const a = await account("gx_quit_c");
  const b = await account("gx_quit_d");
  const invite = await api("POST", "/gauntlets", a.token, { opponent: b.id });
  const id = invite.data.id;
  await api("POST", `/gauntlets/${id}/accept`, b.token);

  await waitFor(a.token, id, "duel");
  const quit = await api("POST", `/gauntlets/${id}/forfeit`, b.token);
  assert.equal(quit.status, 200, JSON.stringify(quit.data));
  assert.equal(quit.data.winner, "a", "сдавшийся второй — побеждает первый");
  assert.equal(quit.data.duel.winner, "a", "дуэль отдана сопернику");

  const move = await api("POST", `/gauntlets/${id}/action`, a.token, { action: { type: "pass" } });
  assert.equal(move.status, 409, "в завершённом режиме ходить нельзя");
});

test("оба «Готов» в запасной минуте сразу запускают дуэль с ареной", async () => {
  const a = await account("gx_ready_a");
  const b = await account("gx_ready_b");
  const invite = await api("POST", "/gauntlets", a.token, { opponent: b.id });
  const id = invite.data.id;
  await api("POST", `/gauntlets/${id}/accept`, b.token);

  await waitFor(a.token, id, "reserve");
  const readyA = await api("POST", `/gauntlets/${id}/ready`, a.token);
  assert.equal(readyA.status, 200, JSON.stringify(readyA.data));
  const readyB = await api("POST", `/gauntlets/${id}/ready`, b.token);
  assert.equal(readyB.status, 200, JSON.stringify(readyB.data));
  assert.equal(readyB.data.stage, "duel", "после двух «Готов» этап — дуэль");
  assert.ok(readyB.data.duel, "дуэль создана сразу, арена не пустая");

  const viewA = (await api("GET", `/gauntlets/${id}`, a.token)).data;
  assert.equal(viewA.stage, "duel");
  assert.ok(viewA.duel, "у первого игрока дуэль есть после перезагрузки вида");
  assert.equal(viewA.duel.a.userId, a.id);
});
