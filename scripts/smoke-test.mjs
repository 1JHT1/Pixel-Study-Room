// API 冒烟测试:注册 -> 形象 -> 布局 -> 进入座位 -> 结束自习 -> 历史 -> 雷达图
// 运行:node scripts/smoke-test.mjs (需先启动后端 3001)

const BASE = process.env.SMOKE_BASE || 'http://localhost:3001';

class Client {
  constructor() {
    this.cookie = '';
  }

  async call(method, path, body) {
    const res = await fetch(`${BASE}${path}`, {
      method,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(this.cookie ? { Cookie: this.cookie } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const setCookie = res.headers.get('set-cookie');
    if (setCookie) this.cookie = setCookie.split(';')[0];
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = { raw: text };
    }
    return { status: res.status, data };
  }
}

let passed = 0;
function assert(cond, message) {
  if (!cond) {
    console.error(`  [FAIL] ${message}`);
    process.exitCode = 1;
    throw new Error(`断言失败: ${message}`);
  }
  passed += 1;
  console.log(`  [ok] ${message}`);
}

const stamp = Date.now();
const a = new Client();
const b = new Client();

console.log('1) 健康检查');
{
  const r = await a.call('GET', '/api/health');
  assert(r.status === 200 && r.data.ok === true, 'GET /api/health 返回 ok');
}

console.log('2) 注册两个用户');
const userA = { username: `ta_${stamp}`, email: `a_${stamp}@test.com`, password: 'secret123' };
const userB = { username: `tb_${stamp}`, email: `b_${stamp}@test.com`, password: 'secret123' };
{
  const rA = await a.call('POST', '/api/auth/register', userA);
  assert(rA.status === 201 && rA.data.user.username === userA.username, '用户 A 注册成功');
  assert(!('passwordHash' in rA.data.user), '返回的用户信息不包含密码哈希');

  const rB = await b.call('POST', '/api/auth/register', userB);
  assert(rB.status === 201, '用户 B 注册成功');

  const dup = await a.call('POST', '/api/auth/register', userA);
  assert(dup.status === 409 && dup.data.code === 'EMAIL_TAKEN', '重复邮箱注册返回 409');

  const bad = await a.call('POST', '/api/auth/register', { username: 'x', email: 'bad', password: '1' });
  assert(bad.status === 400 && bad.data.code === 'VALIDATION_ERROR', '非法注册参数返回 400');
}

console.log('3) 登录态 / 退出 / 再登录');
{
  const me = await a.call('GET', '/api/auth/me');
  assert(me.status === 200 && me.data.user?.username === userA.username, 'GET /api/auth/me 返回当前用户');
  assert(me.data.avatar === null && me.data.activeSession === null, '新用户无形象、无进行中自习');

  const out = await a.call('POST', '/api/auth/logout');
  assert(out.status === 200, '退出登录成功');
  const meAfter = await a.call('GET', '/api/auth/me');
  assert(meAfter.data.user === null, '退出后 /me 返回 null');

  const wrong = await a.call('POST', '/api/auth/login', { identifier: userA.email, password: 'wrong-password' });
  assert(wrong.status === 401, '错误密码登录返回 401');

  const login = await a.call('POST', '/api/auth/login', { identifier: userA.username, password: userA.password, rememberMe: true });
  assert(login.status === 200 && login.data.user.email === userA.email, '用户名 + 密码登录成功(记住我)');
  const setCookie = login.data ? true : true;
  void setCookie;
}

console.log('4) 形象白名单校验与保存');
const avatarA = {
  skin: 'medium', hair: 'curly', hairColor: 'pink', top: 'hoodie', bottom: 'skirt', accessory: 'glasses', expression: 'happy',
};
{
  const invalid = await a.call('PUT', '/api/avatar', { config: { ...avatarA, hair: 'mohawk' } });
  assert(invalid.status === 400, '非法发型被白名单拒绝');

  const get0 = await a.call('GET', '/api/avatar');
  assert(get0.status === 200 && get0.data.avatar === null, '保存前 GET /api/avatar 为 null');

  const saved = await a.call('PUT', '/api/avatar', { config: avatarA });
  assert(saved.status === 200 && saved.data.avatar.config.hair === 'curly', 'PUT /api/avatar 保存成功');

  const got = await a.call('GET', '/api/avatar');
  assert(got.data.avatar?.config.top === 'hoodie', 'GET /api/avatar 返回已保存形象');
}

console.log('5) 座位布局');
{
  const layout = await a.call('GET', '/api/room/layout');
  assert(layout.status === 200, 'GET /api/room/layout 成功');
  assert(layout.data.seats.length === 24, '共 24 个座位');
  const tables = [...new Set(layout.data.seats.map((s) => s.tableId))].sort().join('');
  assert(tables === 'ABCDEF', '桌子为 A-F 六张');
  const tableA = layout.data.seats.filter((s) => s.tableId === 'A');
  assert(tableA.length === 4, '每张桌子 4 个座位');
  assert(tableA.filter((s) => s.side === 'left').length === 2 && tableA.filter((s) => s.side === 'right').length === 2, '每桌左右两侧各 2 座');
  assert(tableA.map((s) => s.id).sort().join(',') === 'A1,A2,A3,A4', 'A 桌编号 A1-A4');
  // 不断言全部座位空闲:数据库里可能已有其他用户正在进行中的自习;只要求后续测试用到的 A1 / F4 空闲
  const smokeSeats = layout.data.seats.filter((s) => s.id === 'A1' || s.id === 'F4');
  assert(smokeSeats.every((s) => s.occupied === null), '冒烟测试用座位 A1 / F4 初始空闲');
}

console.log('6) 进入 / 占座冲突 / 离开');
let sessionId = '';
{
  const enter = await a.call('POST', '/api/room/enter', { seatId: 'A1', goalText: '完成冒烟测试', plannedMinutes: 45, tasksPlanned: 3 });
  assert(enter.status === 201, '用户 A 进入 A1 成功');
  sessionId = enter.data.session.id;
  assert(enter.data.session.status === 'active' && enter.data.session.seatId === 'A1', 'session 状态为 active');
  assert(enter.data.session.avatarConfig.hair === 'curly', '进入时携带默认形象快照');

  const again = await a.call('POST', '/api/room/enter', { seatId: 'A2' });
  assert(again.status === 409 && again.data.code === 'ACTIVE_SESSION_EXISTS', '同一用户不能同时占两个座位');

  const occupiedByB = await b.call('POST', '/api/room/enter', { seatId: 'A1' });
  assert(occupiedByB.status === 409 && occupiedByB.data.code === 'SEAT_OCCUPIED', '他人不能进入已占用座位');

  const layout2 = await b.call('GET', '/api/room/layout');
  const seatA1 = layout2.data.seats.find((s) => s.id === 'A1');
  assert(seatA1.occupied?.username === userA.username && seatA1.occupied.isSelf === false, 'B 看到 A1 被 A 占用');
  assert(seatA1.occupied?.avatarConfig.top === 'hoodie', '座位展示占用者的形象');

  const active = await a.call('GET', '/api/sessions/active');
  assert(active.data.session?.id === sessionId, '刷新恢复:GET /api/sessions/active 返回进行中 session');

  const forbidden = await b.call('GET', `/api/sessions/${sessionId}`);
  assert(forbidden.status === 403, 'B 无法查看 A 的 session(越权防护)');

  const leaveForbidden = await b.call('POST', '/api/room/leave', { sessionId });
  assert(leaveForbidden.status === 403, 'B 无法结束 A 的 session(越权防护)');
}

console.log('7) B 进入另一座位并结束');
{
  const enterB = await b.call('POST', '/api/room/enter', { seatId: 'F4', plannedMinutes: 30, tasksPlanned: 2, goalText: '复盘算法' });
  assert(enterB.status === 201, '用户 B 进入 F4 成功');
  const leaveB = await b.call('POST', '/api/room/leave', {
    sessionId: enterB.data.session.id, tasksDone: 2, focusSegments: 3, hasReview: true, noteWords: 800,
  });
  assert(leaveB.status === 200 && leaveB.data.session.status === 'finished', 'B 结束自习,记录 finished');
  assert(leaveB.data.metrics.length === 8, '结束自习生成 8 条维度指标');
  assert(leaveB.data.session.actualMinutes >= 1, '实际时长至少 1 分钟');
  assert(
    leaveB.data.session.noteText === '' && leaveB.data.session.hasReview === true,
    '未传 noteText 时兼容旧的 hasReview/noteWords 参数',
  );
}

console.log('8) 结束 A 的自习并验证统计');
{
  // 构造恰好 500 个非空白字符的复盘笔记,便于沿用下方「知识产出 50」等断言
  const reviewHead = '今天完成了高数第三章习题,弄懂了拉格朗日中值定理的证明思路。\n明天计划复习泰勒公式。';
  const reviewText = reviewHead + '好'.repeat(500 - reviewHead.replace(/\s/g, '').length);
  const leave = await a.call('POST', '/api/room/leave', {
    sessionId, tasksDone: 2, focusSegments: 2, hasReview: false, noteWords: 0, noteText: reviewText,
  });
  assert(leave.status === 200 && leave.data.session.status === 'finished', 'A 结束自习成功');
  assert(leave.data.session.noteText === reviewText, '复盘笔记原文已保存(noteText)');
  assert(leave.data.session.hasReview === true && leave.data.session.noteWords === 500, '以复盘原文为准重算字数与是否有复盘');
  const metrics = Object.fromEntries(leave.data.metrics.map((m) => [m.dimension, m]));
  assert(metrics.task_completion?.score === 66.7, '任务完成度 2/3 ≈ 66.7');
  assert(metrics.review_frequency?.score === 100, '有复盘 -> 复盘频率 100');
  assert(metrics.knowledge_output?.score === 50, '笔记 500 字 -> 知识产出 50');
  assert(metrics.focus_segments?.score === 33.3, '专注段 2 -> 33.3');
  assert(metrics.streak_days?.score === 14.3, '连续 1 天 -> 14.3');

  const leaveAgain = await a.call('POST', '/api/room/leave', { sessionId });
  assert(leaveAgain.status === 409 && leaveAgain.data.code === 'SESSION_FINISHED', '重复结束返回 409');

  const history = await a.call('GET', '/api/sessions');
  assert(history.data.sessions.length === 1 && history.data.sessions[0].metrics.length === 8, 'GET /api/sessions 返回历史记录与指标');
  assert(history.data.sessions[0].noteText === reviewText, '历史记录包含复盘笔记原文');

  const detail = await a.call('GET', `/api/sessions/${sessionId}`);
  assert(detail.status === 200 && detail.data.session.noteText === reviewText, '单条自习详情返回复盘笔记原文');

  const radarAll = await a.call('GET', '/api/stats/radar');
  assert(radarAll.status === 200 && radarAll.data.empty === false, '历史雷达图有数据');
  assert(radarAll.data.dimensions.length === 8, '雷达图 8 个维度');
  const dims = Object.fromEntries(radarAll.data.dimensions.map((d) => [d.key, d.score]));
  assert(dims.task_completion === 66.7, '雷达图任务完成度聚合 66.7');
  assert(dims.review_frequency === 100, '雷达图复盘频率 100');
  assert(dims.knowledge_output === 50, '雷达图知识产出 50');
  assert(dims.regularity === 100, '单次自习学习规律 100');
  assert(radarAll.data.summary.currentStreak === 1 && radarAll.data.summary.sessionCount === 1, '汇总:连续 1 天、1 次自习');

  // 统计不限制时间范围:带旧 range 参数也应返回同一份全历史数据
  const radarIgnoreRange = await a.call('GET', '/api/stats/radar?range=7d');
  assert(
    radarIgnoreRange.status === 200 && radarIgnoreRange.data.summary.sessionCount === 1 && radarIgnoreRange.data.dimensions.length === 8,
    '统计不限制时间范围(忽略 range 参数)',
  );
}

console.log('9) 空数据用户与主题偏好');
{
  const c = new Client();
  const userC = { username: `tc_${stamp}`, email: `c_${stamp}@test.com`, password: 'secret123' };
  const reg = await c.call('POST', '/api/auth/register', userC);
  assert(reg.status === 201, '用户 C 注册成功');
  const radar = await c.call('GET', '/api/stats/radar');
  assert(radar.status === 200 && radar.data.empty === true && radar.data.dimensions.length === 8, '无数据雷达图返回 empty + 8 维示例说明');
  const theme = await c.call('PUT', '/api/auth/theme', { theme: 'night' });
  assert(theme.status === 200 && theme.data.user.themePref === 'night', '主题偏好同步成功');
  const badTheme = await c.call('PUT', '/api/auth/theme', { theme: 'dark' });
  assert(badTheme.status === 400, '非法主题值返回 400');
  // 未登录访问受保护接口
  const anon = new Client();
  const unauth = await anon.call('GET', '/api/room/layout');
  assert(unauth.status === 401, '未登录访问布局接口返回 401');
}

console.log('10) 每日任务(墙上日历):添加 / 切换完成 / 按天查看 / 删除');
{
  const range0 = await a.call('GET', '/api/tasks?from=2026-12-01&to=2026-12-31');
  assert(range0.status === 200 && range0.data.tasks.length === 0, '新用户当月暂无任务');

  const badDate = await a.call('GET', '/api/tasks?from=2026-13-01&to=2026-12-31');
  assert(badDate.status === 400 && badDate.data.code === 'VALIDATION_ERROR', '非法日期查询返回 400');
  const badRange = await a.call('GET', '/api/tasks?from=2026-12-31&to=2026-12-01');
  assert(badRange.status === 400, '起止日期颠倒返回 400');

  const add1 = await a.call('POST', '/api/tasks', { date: '2026-12-27', title: '  背 50 个单词  ' });
  assert(add1.status === 201 && add1.data.task.title === '背 50 个单词', '为指定日期添加任务(标题自动去首尾空格)');
  assert(add1.data.task.done === false && add1.data.task.completedAt === null, '新任务默认未完成、无完成时间');
  const task1Id = add1.data.task.id;

  const addEmpty = await a.call('POST', '/api/tasks', { date: '2026-12-27', title: '   ' });
  assert(addEmpty.status === 400 && addEmpty.data.code === 'VALIDATION_ERROR', '空任务标题返回 400');

  const add2 = await a.call('POST', '/api/tasks', { date: '2026-12-27', title: '刷高数第三章习题' });
  const add3 = await a.call('POST', '/api/tasks', { date: '2026-12-26', title: '整理英语错题' });
  assert(add2.status === 201 && add3.status === 201, '同一天可添加多条任务,也可给其他日期添加任务');

  const range = await a.call('GET', '/api/tasks?from=2026-12-26&to=2026-12-27');
  assert(range.data.tasks.length === 3, '按日期范围查询返回全部 3 条任务');
  assert(range.data.tasks[0].date === '2026-12-26' && range.data.tasks[0].title === '整理英语错题', '范围结果按日期升序排列');
  const day27 = await a.call('GET', '/api/tasks?from=2026-12-27&to=2026-12-27');
  assert(day27.data.tasks.length === 2 && day27.data.tasks[0].title === '背 50 个单词', '按单日查询返回当天任务(按创建顺序)');

  const forbiddenToggle = await b.call('PATCH', `/api/tasks/${task1Id}`, { done: true });
  assert(forbiddenToggle.status === 403 && forbiddenToggle.data.code === 'FORBIDDEN', '他人不能切换任务完成状态(越权防护)');
  const forbiddenDelete = await b.call('DELETE', `/api/tasks/${task1Id}`);
  assert(forbiddenDelete.status === 403, '他人不能删除任务(越权防护)');

  const badToggle = await a.call('PATCH', `/api/tasks/${task1Id}`, { done: 'yes' });
  assert(badToggle.status === 400, '非法 done 参数返回 400');

  const done = await a.call('PATCH', `/api/tasks/${task1Id}`, { done: true });
  assert(done.status === 200 && done.data.task.done === true, '点击切换任务为已完成');
  assert(
    typeof done.data.task.completedAt === 'string' && !Number.isNaN(Date.parse(done.data.task.completedAt)),
    '完成后记录完成时间(completedAt)',
  );
  const undone = await a.call('PATCH', `/api/tasks/${task1Id}`, { done: false });
  assert(undone.data.task.done === false && undone.data.task.completedAt === null, '取消完成会清空完成时间');
  const doneAgain = await a.call('PATCH', `/api/tasks/${task1Id}`, { done: true });
  assert(doneAgain.data.task.done === true, '可再次标记为完成');

  const day27After = await a.call('GET', '/api/tasks?from=2026-12-27&to=2026-12-27');
  const doneCount = day27After.data.tasks.filter((t) => t.done).length;
  assert(doneCount === 1 && day27After.data.tasks.length === 2, '按天查询可回看当天完成情况(1/2 已完成)');

  const del = await a.call('DELETE', `/api/tasks/${add3.data.task.id}`);
  assert(del.status === 200 && del.data.ok === true, '删除任务成功');
  const afterDel = await a.call('GET', '/api/tasks?from=2026-12-26&to=2026-12-27');
  assert(afterDel.data.tasks.length === 2 && afterDel.data.tasks.every((t) => t.date === '2026-12-27'), '删除后范围查询不再包含该任务');
  const delMissing = await a.call('DELETE', `/api/tasks/${add3.data.task.id}`);
  assert(delMissing.status === 404 && delMissing.data.code === 'TASK_NOT_FOUND', '删除已不存在的任务返回 404');

  const anonTasks = new Client();
  const unauthTasks = await anonTasks.call('GET', '/api/tasks?from=2026-12-01&to=2026-12-31');
  assert(unauthTasks.status === 401, '未登录访问任务接口返回 401');

  const otherUser = await b.call('GET', '/api/tasks?from=2026-12-01&to=2026-12-31');
  assert(otherUser.status === 200 && otherUser.data.tasks.length === 0, '任务按用户隔离:其他用户看不到 A 的任务');
}

console.log('11) 成就栏徽章(随机像素徽章 / 2 行 × 5 挂栏 / 点亮 / 宝箱 / 取出挂回)');
{
  const d = new Client();
  const userD = { username: `td_${stamp}`, email: `d_${stamp}@test.com`, password: 'secret123' };
  const regD = await d.call('POST', '/api/auth/register', userD);
  assert(regD.status === 201, '用户 D 注册成功');

  const init = await d.call('GET', '/api/achievements');
  assert(init.status === 200 && init.data.achievements.length === 0, '新用户成就栏为空');
  assert(init.data.boardSlots === 10 && init.data.chestCapacity === 100, '返回 2 行 × 5 共 10 个槽位与宝箱容量 100');

  const anonAch = new Client();
  const unauthAch = await anonAch.call('GET', '/api/achievements');
  assert(unauthAch.status === 401, '未登录访问成就接口返回 401');
  const emptyTitle = await d.call('POST', '/api/achievements', { title: '   ' });
  assert(emptyTitle.status === 400 && emptyTitle.data.code === 'VALIDATION_ERROR', '空成就内容返回 400');

  // 连续创建 12 个成就:前 10 个依次挂上 0..9 槽位,后 2 个进入未挂出列表
  const created = [];
  const badgeTypes = new Set();
  for (let i = 1; i <= 12; i += 1) {
    const r = await d.call('POST', '/api/achievements', { title: `成就 ${i}` });
    assert(r.status === 201, `创建第 ${i} 个成就成功`);
    const ach = r.data.achievement;
    created.push(ach);
    badgeTypes.add(ach.badgeType);
    assert(Number.isInteger(ach.badgeType) && ach.badgeType >= 0 && ach.badgeType < 10, `第 ${i} 个成就随机到 0..9 徽章`);
    assert(ach.lit === false && ach.stored === false, `第 ${i} 个成就默认未点亮、不在宝箱`);
    assert(ach.slot === (i <= 10 ? i - 1 : null), i <= 10 ? `第 ${i} 个成就挂在槽位 ${i - 1}` : `挂栏满后第 ${i} 个成就进入未挂出列表`);
  }
  assert(badgeTypes.size >= 2, '多次创建随机出不同徽章(非固定)');
  assert(
    created.filter((x) => x.slot !== null).map((x) => x.slot).sort((x, y) => x - y).join(',') === '0,1,2,3,4,5,6,7,8,9',
    '2 行 × 5 共 10 个槽位全部占满且不重复',
  );

  const first = created[0];
  const second = created[1];
  const pendingA = created[10];

  const forbiddenLight = await b.call('PATCH', `/api/achievements/${first.id}`, { action: 'light' });
  assert(forbiddenLight.status === 403 && forbiddenLight.data.code === 'FORBIDDEN', '他人不能点亮成就(越权防护)');
  const forbiddenStore = await b.call('PATCH', `/api/achievements/${first.id}`, { action: 'store' });
  assert(forbiddenStore.status === 403, '他人不能存放成就(越权防护)');
  const missing = await d.call('PATCH', '/api/achievements/not-exist-id', { action: 'light' });
  assert(missing.status === 404 && missing.data.code === 'ACHIEVEMENT_NOT_FOUND', '操作不存在的成就返回 404');
  const badAction = await d.call('PATCH', `/api/achievements/${first.id}`, { action: 'sell' });
  assert(badAction.status === 400, '非法 action 返回 400');

  const storeUnlit = await d.call('PATCH', `/api/achievements/${first.id}`, { action: 'store' });
  assert(storeUnlit.status === 409 && storeUnlit.data.code === 'NOT_LIT', '未点亮的灰色徽章不能存入宝箱');

  const light = await d.call('PATCH', `/api/achievements/${first.id}`, { action: 'light' });
  assert(light.status === 200 && light.data.achievement.lit === true, '点亮成就徽章成功');
  assert(
    typeof light.data.achievement.litAt === 'string' && !Number.isNaN(Date.parse(light.data.achievement.litAt)),
    '点亮后记录 litAt 时间',
  );
  assert(light.data.achievement.slot === 0 && light.data.achievement.stored === false, '点亮后徽章仍留在槽位 0');
  const lightAgain = await d.call('PATCH', `/api/achievements/${first.id}`, { action: 'light' });
  assert(lightAgain.status === 200 && lightAgain.data.achievement.lit === true, '重复点亮幂等返回成功');
  const hangHung = await d.call('PATCH', `/api/achievements/${first.id}`, { action: 'hang' });
  assert(hangHung.status === 409 && hangHung.data.code === 'ALREADY_HUNG', '已挂在成就栏的徽章不能重复挂');

  const hangFull = await d.call('PATCH', `/api/achievements/${pendingA.id}`, { action: 'hang' });
  assert(hangFull.status === 409 && hangFull.data.code === 'BOARD_FULL', '挂栏已满时挂上徽章返回 409 BOARD_FULL');

  const storeFirst = await d.call('PATCH', `/api/achievements/${first.id}`, { action: 'store' });
  assert(
    storeFirst.status === 200 && storeFirst.data.achievement.stored === true && storeFirst.data.achievement.slot === null,
    '已点亮徽章存入宝箱后腾出槽位',
  );
  const storeAgain = await d.call('PATCH', `/api/achievements/${first.id}`, { action: 'store' });
  assert(storeAgain.status === 409 && storeAgain.data.code === 'ALREADY_STORED', '已在宝箱中的徽章不能重复存放');
  const retrieveNotStored = await d.call('PATCH', `/api/achievements/${second.id}`, { action: 'retrieve' });
  assert(retrieveNotStored.status === 409 && retrieveNotStored.data.code === 'NOT_STORED', '不在宝箱中的徽章不能取出');

  const hangPending = await d.call('PATCH', `/api/achievements/${pendingA.id}`, { action: 'hang' });
  assert(hangPending.status === 200 && hangPending.data.achievement.slot === 0, '未挂出的徽章可挂到空出的槽位 0');

  const retrieveFull = await d.call('PATCH', `/api/achievements/${first.id}`, { action: 'retrieve' });
  assert(retrieveFull.status === 409 && retrieveFull.data.code === 'BOARD_FULL', '成就栏挂满时取出宝箱徽章返回 409 BOARD_FULL');

  const lightSecond = await d.call('PATCH', `/api/achievements/${second.id}`, { action: 'light' });
  assert(lightSecond.status === 200 && lightSecond.data.achievement.lit === true, '点亮第二个成就徽章');
  const storeSecond = await d.call('PATCH', `/api/achievements/${second.id}`, { action: 'store' });
  assert(storeSecond.status === 200 && storeSecond.data.achievement.stored === true, '第二个已点亮徽章存入宝箱,腾出槽位 1');

  const retrieve = await d.call('PATCH', `/api/achievements/${first.id}`, { action: 'retrieve' });
  assert(
    retrieve.status === 200 && retrieve.data.achievement.stored === false && retrieve.data.achievement.slot === 1,
    '宝箱中的徽章可取出并重新挂回空槽位 1',
  );
  const listD = await d.call('GET', '/api/achievements');
  assert(listD.data.achievements.length === 12, '全部 12 个成就均保留');
  assert(
    listD.data.achievements.filter((x) => x.stored).map((x) => x.id).join(',') === second.id,
    '宝箱中现有且仅有 1 个徽章(第二个)',
  );

  // 宝箱容量上限 100:再创建 100 个成就,全部点亮并尝试存入宝箱
  let fullHit = null;
  let storedNew = 0;
  for (let i = 1; i <= 100; i += 1) {
    const made = await d.call('POST', '/api/achievements', { title: `容量测试 ${i}` });
    const id = made.data.achievement.id;
    await d.call('PATCH', `/api/achievements/${id}`, { action: 'light' });
    const st = await d.call('PATCH', `/api/achievements/${id}`, { action: 'store' });
    if (st.status === 200) storedNew += 1;
    else fullHit = st;
  }
  assert(storedNew === 99, '宝箱已存 1 个时可再存入 99 个(共 100)');
  assert(fullHit?.status === 409 && fullHit.data.code === 'CHEST_FULL', '宝箱满 100 个后再存放返回 409 CHEST_FULL');
  const listFull = await d.call('GET', '/api/achievements');
  assert(listFull.data.achievements.filter((x) => x.stored).length === 100, '宝箱内徽章数量停留在容量上限 100');
  assert(listFull.data.achievements.length === 112, '超过挂栏的徽章仍保留在成就列表中');
}

console.log('12) 每日任务沿用昨天(可选择想沿用的任务)');
{
  const e = new Client();
  const userE = { username: `te_${stamp}`, email: `e_${stamp}@test.com`, password: 'secret123' };
  const regE = await e.call('POST', '/api/auth/register', userE);
  assert(regE.status === 201, '用户 E 注册成功');

  const d1 = await e.call('POST', '/api/tasks', { date: '2026-12-30', title: '背单词' });
  const d2 = await e.call('POST', '/api/tasks', { date: '2026-12-30', title: '写高数作业' });
  const d3 = await e.call('POST', '/api/tasks', { date: '2026-12-30', title: '整理错题' });
  assert(d1.status === 201 && d2.status === 201 && d3.status === 201, '昨天(12-30)添加 3 条任务');
  await e.call('PATCH', `/api/tasks/${d1.data.task.id}`, { done: true });
  const id1 = d1.data.task.id;
  const id2 = d2.data.task.id;
  const id3 = d3.data.task.id;

  const badDate = await e.call('POST', '/api/tasks/carry-over', { date: '2026-02-30', taskIds: [id1] });
  assert(badDate.status === 400 && badDate.data.code === 'VALIDATION_ERROR', '沿用任务非法日期返回 400');
  const noPick = await e.call('POST', '/api/tasks/carry-over', { date: '2026-12-31', taskIds: [] });
  assert(noPick.status === 400 && noPick.data.code === 'VALIDATION_ERROR', '未勾选任何任务返回 400');
  const anonCarry = new Client();
  const unauthCarry = await anonCarry.call('POST', '/api/tasks/carry-over', { date: '2026-12-31', taskIds: [id1] });
  assert(unauthCarry.status === 401, '未登录沿用任务返回 401');

  // 只勾选「背单词」「整理错题」,不沿用「写高数作业」
  const partial = await e.call('POST', '/api/tasks/carry-over', { date: '2026-12-31', taskIds: [id1, id3] });
  assert(
    partial.status === 200 && partial.data.from === '2026-12-30' && partial.data.date === '2026-12-31',
    '沿用任务返回来源日期与目标日期',
  );
  assert(partial.data.created === 2 && partial.data.skipped === 0, '只沿用勾选的 2 条昨天任务');
  assert(
    partial.data.tasks.map((t) => t.title).join(',') === '背单词,整理错题',
    '仅勾选的任务被复制到目标日期且保持昨天顺序',
  );
  assert(
    partial.data.tasks.every((t) => t.done === false && t.completedAt === null),
    '沿用的任务均为未完成状态(昨天已完成的也重置)',
  );

  const dupAdd = await e.call('POST', '/api/tasks', { date: '2026-12-31', title: '背单词' });
  assert(dupAdd.status === 201, '当天手动添加一条与昨天同名的任务');
  // 再次勾选昨天全部 3 条:背单词/整理错题当天已有被跳过,只新建未沿用过的「写高数作业」
  const carryRest = await e.call('POST', '/api/tasks/carry-over', { date: '2026-12-31', taskIds: [id1, id2, id3] });
  assert(carryRest.data.created === 1 && carryRest.data.skipped === 2, '已沿用/同名任务跳过,只新增未沿用过的任务');
  assert(carryRest.data.tasks.length === 4, '再次沿用后当天任务总数为 4');

  // 跨年沿用 12-31 的全部任务(4 条中含 2 条同名「背单词」)
  const dec31 = await e.call('GET', '/api/tasks?from=2026-12-31&to=2026-12-31');
  const dec31Ids = dec31.data.tasks.map((t) => t.id);
  const crossYear = await e.call('POST', '/api/tasks/carry-over', { date: '2027-01-01', taskIds: dec31Ids });
  assert(
    crossYear.data.from === '2026-12-31' && crossYear.data.created === 3 && crossYear.data.skipped === 1,
    '跨年沿用 12-31 的任务并跳过重复标题',
  );
  assert(
    crossYear.data.tasks.length === 3 && crossYear.data.tasks.every((t) => t.date === '2027-01-01'),
    '跨年沿用任务归属目标日期',
  );

  const ghostCarry = await e.call('POST', '/api/tasks/carry-over', { date: '2027-01-03', taskIds: ['ghost-id'] });
  assert(
    ghostCarry.status === 200 &&
      ghostCarry.data.created === 0 &&
      ghostCarry.data.skipped === 0 &&
      ghostCarry.data.tasks.length === 0,
    '勾选的任务不存在时沿用 0 条',
  );

  const emptyCarry = await e.call('POST', '/api/tasks/carry-over', { date: '2026-12-29', taskIds: [id1] });
  assert(
    emptyCarry.status === 200 &&
      emptyCarry.data.created === 0 &&
      emptyCarry.data.skipped === 0 &&
      emptyCarry.data.tasks.length === 0,
    '昨天没有任务时沿用返回 0 条',
  );

  const otherCarry = await b.call('POST', '/api/tasks/carry-over', {
    date: '2027-01-02',
    taskIds: crossYear.data.tasks.map((t) => t.id),
  });
  assert(
    otherCarry.status === 200 && otherCarry.data.created === 0 && otherCarry.data.tasks.length === 0,
    '沿用任务按用户隔离',
  );
}

console.log(`\n全部通过: ${passed} 项断言`);
