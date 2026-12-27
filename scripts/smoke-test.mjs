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

console.log(`\n全部通过: ${passed} 项断言`);
