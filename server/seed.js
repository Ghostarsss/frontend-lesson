// 种子数据：幂等清库重建。账号密码均为 123456（仅演示，生产须改密）
// 每个页面都预置演示数据：院长待审批、管理员待审核、异常待办、交付归还、消息、审计等均非空。
const bcrypt = require('bcryptjs');
const { db } = require('./db');
const { nowISO } = require('./helpers');

// 相对今天的工作日日期（跳过周末），保证待审核/待审批数据不会一打开就过期
function weekdayOffset(days) {
  const d = new Date(); d.setHours(12, 0, 0, 0);
  const step = days >= 0 ? 1 : -1;
  let left = Math.abs(days);
  while (left > 0) { d.setDate(d.getDate() + step); if (![0, 6].includes(d.getDay())) left--; }
  return d.toISOString().slice(0, 10);
}
const at = (days, time) => `${weekdayOffset(days)}T${time}:00`;
const deadline = startISO => new Date(new Date(startISO) - 3600e3).toISOString();

function seed() {
  const tables = ['notifications','audit_logs','borrowing_items','borrowings','post_use_checks','reservations','occupancies','date_exceptions','open_rules','lab_admins','lab_applications','equipments','labs','users'];
  db.exec('PRAGMA foreign_keys=OFF;');
  for (const t of tables) db.exec(`DELETE FROM ${t}; DELETE FROM sqlite_sequence WHERE name='${t}';`);
  db.exec('PRAGMA foreign_keys=ON;');
  const hash = bcrypt.hashSync('123456', 8);
  const insUser = db.prepare('INSERT INTO users(username,password_hash,display_name,roles,created_at) VALUES(?,?,?,?,?)');
  const users = {};
  const defs = [
    ['super1','超级管理员',['super_admin']],
    ['dean1','院长',['dean']],
    ['teacher1','教师一',['teacher']],
    ['teacher2','教师二',['teacher']],
    ['teacher3','教师三',['teacher']],
    ['admin1','管理员一',['lab_admin']],
    ['admin2','管理员二',['lab_admin']],
    ['adminTeacher','管理员兼教师',['teacher','lab_admin']],
    ['student1','学生一',['student']],
  ];
  for (const [u,n,r] of defs) { const info = insUser.run(u, hash, n, JSON.stringify(r), nowISO()); users[u] = Number(info.lastInsertRowid); }

  const insLab = db.prepare('INSERT INTO labs(name,type,location,capacity,purpose,instructions,published,updated_at) VALUES(?,?,?,?,?,?,?,?)');
  const lab1 = Number(insLab.run('计算实验室A','教学实验室','实验楼301',30,'程序设计与数据结构实验','请保持整洁，离场关机',1,nowISO()).lastInsertRowid);
  const lab2 = Number(insLab.run('智能科研实验室','科研实验室','实验楼402',20,'人工智能科研项目','需提前预约，贵重设备登记使用',1,nowISO()).lastInsertRowid);
  const lab3 = Number(insLab.run('网络实验室','教学实验室','实验楼305',40,'计算机网络实验','网线用后归位',1,nowISO()).lastInsertRowid);
  const lab4 = Number(insLab.run('新建未发布实验室','教学实验室','实验楼310',25,'待配置','',0,nowISO()).lastInsertRowid);
  const lab5 = Number(insLab.run('嵌入式实验室','科研实验室','实验楼408',15,'嵌入式系统开发','开发板借用须登记',1,nowISO()).lastInsertRowid);
  const insAdmin = db.prepare('INSERT INTO lab_admins(user_id,lab_id,granted_by) VALUES(?,?,?)');
  insAdmin.run(users.admin1, lab1, users.super1); insAdmin.run(users.admin1, lab2, users.super1);
  insAdmin.run(users.admin2, lab3, users.super1); insAdmin.run(users.admin2, lab5, users.super1);
  insAdmin.run(users.adminTeacher, lab1, users.super1);
  insAdmin.run(users.admin1, lab4, users.super1);
  const insRule = db.prepare('INSERT INTO open_rules(lab_id,weekday,start_time,end_time) VALUES(?,?,?,?)');
  for (const labId of [lab1,lab2,lab3,lab4,lab5]) for (let d=1;d<=5;d++) insRule.run(labId, d, '08:00','22:00');

  const insEq = db.prepare('INSERT INTO equipments(asset_code,name,lab_id,location,borrowable,occupancy_status,condition_status,status_reason,updated_at) VALUES(?,?,?,?,?,?,?,?,?)');
  const eq = {};
  const eqDefs = [
    ['EQ001','示波器',lab1,'柜1',1,'空闲','正常',''],
    ['EQ002','信号发生器',lab1,'柜1',1,'空闲','正常',''],
    ['EQ003','开发板套件',lab1,'柜2',1,'使用中','正常',''],
    ['EQ004','高性能工作站',lab2,'工位1',1,'空闲','正常',''],
    ['EQ005','GPU服务器',lab2,'机房',0,'空闲','正常','固定设备不可外借'],
    ['EQ006','交换机',lab3,'柜1',1,'空闲','损坏','端口损坏待修'],
    ['EQ007','路由器',lab3,'柜1',1,'空闲','维修中','送修中'],
    ['EQ008','网线测试仪',lab3,'柜2',1,'空闲','正常',''],
    ['EQ009','逻辑分析仪',lab1,'柜2',1,'空闲','正常',''],
    ['EQ010','投影仪',lab3,'讲台',1,'空闲','正常',''],
    ['EQ011','深度学习工作站',lab2,'工位2',1,'已预留','正常',''],
    ['EQ012','嵌入式开发板',lab5,'柜1',1,'空闲','正常',''],
    ['EQ013','传感器套件',lab5,'柜1',1,'空闲','正常',''],
    ['EQ014','万用表',lab5,'工具柜',1,'空闲','正常',''],
    ['EQ015','笔记本电脑',lab2,'柜3',1,'空闲','正常',''],
    ['EQ016','3D打印机',lab5,'角落工位',0,'空闲','停用','喷头堵塞停用'],
  ];
  for (const [code,name,labId,loc,borrowable,occ,cond,reason] of eqDefs) {
    eq[code] = Number(insEq.run(code,name,labId,loc,borrowable,occ,cond,reason,nowISO()).lastInsertRowid);
  }

  // 实验室创建申请：3 条待院长审批 + 1 条已通过（生成未发布档案 lab4）+ 1 条已驳回
  const insApp = db.prepare('INSERT INTO lab_applications(applicant_id,name,type,location,capacity,purpose,status,reviewer_id,review_reason,created_lab_id,created_at,reviewed_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)');
  const app1 = Number(insApp.run(users.teacher1,'软件测试实验室','教学实验室','实验楼312',30,'软件测试课程实验','pending',null,'',null,nowISO(),null).lastInsertRowid);
  const app2 = Number(insApp.run(users.teacher2,'大数据实验室','科研实验室','实验楼410',20,'大数据分析科研','pending',null,'',null,nowISO(),null).lastInsertRowid);
  const app3 = Number(insApp.run(users.teacher3,'物联网实验室','教学实验室','实验楼315',25,'物联网综合实验','pending',null,'',null,nowISO(),null).lastInsertRowid);
  insApp.run(users.teacher1,'新建未发布实验室','教学实验室','实验楼310',25,'待配置','approved',users.dean1,'',lab4,nowISO(),nowISO());
  insApp.run(users.teacher2,'电竞实验室','教学实验室','实验楼101',50,'电竞训练','rejected',users.dean1,'与教学定位不符',null,nowISO(),nowISO());

  // 预约：待审核/已通过/待使用确认/待异常处理/已结束/已驳回/已取消 各有数据
  const insRes = db.prepare('INSERT INTO reservations(lab_id,applicant_id,contact_name,contact_phone,purpose_category,purpose,class_name,people,start_at,end_at,status,result_reason,review_deadline,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
  const res = (labId, who, cat, purpose, cls, people, start, end, status, reason='') =>
    Number(insRes.run(labId, users[who], defs.find(d=>d[0]===who)[1], '13800000000', cat, purpose, cls, people, start, end, status, reason, deadline(start), nowISO(), nowISO()).lastInsertRowid);
  const resPending1 = res(lab1,'teacher1','教师代学生班级申请','数据结构上机实验','软件24-1',28, at(5,'10:00'), at(5,'12:00'), '待审核');
  const resPending2 = res(lab3,'teacher2','教师组织实验','网络协议抓包实验','',20, at(6,'14:00'), at(6,'16:00'), '待审核');
  const resPending3 = res(lab2,'teacher3','教师组织实验','模型训练调试','',5, at(7,'09:00'), at(7,'11:00'), '待审核');
  const resPending4 = res(lab5,'teacher1','教师组织实验','嵌入式驱动调试','',4, at(8,'15:00'), at(8,'17:00'), '待审核');
  const resApproved1 = res(lab1,'teacher2','教师代学生班级申请','Java程序设计实验','软件24-2',26, at(5,'14:00'), at(5,'16:00'), '已通过');
  res(lab3,'teacher1','教师组织实验','交换机配置实验','',18, at(9,'10:00'), at(9,'12:00'), '已通过');
  res(lab2,'teacher1','教师组织实验','科研项目例会与实验','',6, at(10,'13:00'), at(10,'15:00'), '已通过');
  const resPostUse = res(lab1,'teacher1','教师组织实验','算法实验','',12, at(-1,'10:00'), at(-1,'12:00'), '待使用确认');
  const resException = res(lab3,'teacher2','教师组织实验','路由配置实验','',15, at(-2,'14:00'), at(-2,'16:00'), '待异常处理');
  const resDone = res(lab1,'teacher2','教师组织实验','操作系统实验','',10, at(-3,'09:00'), at(-3,'11:00'), '已结束');
  res(lab2,'teacher3','教师组织实验','临时加练','',3, at(6,'18:00'), at(6,'20:00'), '已驳回','时段与科研安排冲突');
  res(lab5,'teacher3','教师组织实验','传感器标定','',2, at(11,'10:00'), at(11,'11:00'), '已取消','申请人取消');
  const insCheck = db.prepare('INSERT INTO post_use_checks(reservation_id,items,exception_note,checked_by,checked_at) VALUES(?,?,?,?,?)');
  insCheck.run(resException, JSON.stringify([true,false,true]), '一台交换机网线未归位', users.teacher2, nowISO());
  insCheck.run(resDone, JSON.stringify([true,true,true]), '', users.teacher2, nowISO());

  // 设备借用：待院长审批/待交付/借用中/已归还/已驳回/已取消 各有数据
  const insBor = db.prepare('INSERT INTO borrowings(borrower_id,lab_id,purpose,pickup_at,return_at,status,reviewer_id,review_reason,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)');
  const insItem = db.prepare('INSERT INTO borrowing_items(borrowing_id,equipment_id,quantity) VALUES(?,?,1)');
  const bor = (who, labId, purpose, pickup, ret, status, eqCodes, reviewer=null, reason='') => {
    const id = Number(insBor.run(users[who], labId, purpose, pickup, ret, status, reviewer, reason, nowISO(), nowISO()).lastInsertRowid);
    eqCodes.forEach(c => insItem.run(id, eq[c]));
    return id;
  };
  const borPending1 = bor('teacher1', lab1, '电子实验测量', at(5,'09:00'), at(5,'18:00'), '待院长审批', ['EQ001']);
  const borPending2 = bor('teacher2', lab3, '网络布线测试', at(6,'09:00'), at(7,'18:00'), '待院长审批', ['EQ008','EQ010']);
  const borPending3 = bor('teacher3', lab5, '嵌入式课程设计', at(7,'10:00'), at(9,'18:00'), '待院长审批', ['EQ012','EQ013']);
  const borDeliver = bor('teacher2', lab2, '模型训练', at(5,'10:00'), at(8,'18:00'), '待交付', ['EQ011'], users.dean1);
  const borUsing = bor('teacher1', lab1, '单片机实验', at(-1,'09:00'), at(4,'18:00'), '借用中', ['EQ003'], users.dean1);
  bor('teacher3', lab2, '数据处理', at(-5,'09:00'), at(-3,'18:00'), '已归还', ['EQ015'], users.dean1);
  bor('teacher1', lab3, '临时借用交换机', at(6,'09:00'), at(6,'18:00'), '已驳回', ['EQ006'], users.dean1, '设备损坏不可借');
  bor('teacher2', lab1, '信号测量', at(8,'09:00'), at(8,'18:00'), '已取消', ['EQ009']);

  // 占用与日期例外
  const insOcc = db.prepare('INSERT INTO occupancies(lab_id,kind,start_at,end_at,reason,created_by,created_at) VALUES(?,?,?,?,?,?,?)');
  insOcc.run(lab1,'teaching', at(12,'08:00'), at(12,'12:00'), '期末上机考试', users.admin1, nowISO());
  insOcc.run(lab3,'maintenance', at(13,'08:00'), at(13,'18:00'), '网络设备维护', users.admin2, nowISO());
  insOcc.run(lab2,'closure', at(14,'08:00'), at(14,'22:00'), '实验室安全检查', users.admin1, nowISO());
  const insExc = db.prepare('INSERT INTO date_exceptions(lab_id,date,closed,start_time,end_time,reason) VALUES(?,?,?,?,?,?)');
  insExc.run(lab1, weekdayOffset(15), 1, null, null, '节假日关闭');
  insExc.run(lab3, weekdayOffset(16), 0, '09:00', '17:00', '缩短开放时间');

  // 站内消息：每个角色都有未读/已读
  const insNoti = db.prepare('INSERT INTO notifications(user_id,event_key,title,body,ref_type,ref_id,is_read,created_at) VALUES(?,?,?,?,?,?,?,?)');
  insNoti.run(users.dean1, `seed-labapp-${app1}`, '新实验室创建申请', `申请 #${app1}：软件测试实验室`, 'lab_application', app1, 0, nowISO());
  insNoti.run(users.dean1, `seed-borrow-${borPending1}`, '新设备借用待审批', `借用 #${borPending1}`, 'borrowing', borPending1, 0, nowISO());
  insNoti.run(users.admin1, `seed-res-${resPending1}`, '新预约待审核', `预约 #${resPending1} 待审核`, 'reservation', resPending1, 0, nowISO());
  insNoti.run(users.admin2, `seed-res-${resPending2}`, '新预约待审核', `预约 #${resPending2} 待审核`, 'reservation', resPending2, 0, nowISO());
  insNoti.run(users.admin2, `seed-postuse-${resException}`, '用后异常待处理', `预约 #${resException} 报告异常`, 'reservation', resException, 0, nowISO());
  insNoti.run(users.teacher1, `seed-res-approved-${resApproved1}`, '预约已通过', `预约 #${resApproved1} 已通过`, 'reservation', resApproved1, 0, nowISO());
  insNoti.run(users.teacher1, `seed-postuse-${resPostUse}`, '待使用确认', `预约 #${resPostUse} 已结束，请完成使用后确认`, 'reservation', resPostUse, 0, nowISO());
  insNoti.run(users.teacher2, `seed-borrow-deliver-${borDeliver}`, '借用已通过待交付', `借用 #${borDeliver} 已通过`, 'borrowing', borDeliver, 1, nowISO());
  insNoti.run(users.super1, 'seed-grant', '授权已生效', '管理员一负责实验室 1、2，管理员二负责实验室 3、5', '', null, 1, nowISO());

  // 审计记录
  const insAudit = db.prepare('INSERT INTO audit_logs(actor_id,lab_id,action,target_type,target_id,detail,created_at) VALUES(?,?,?,?,?,?,?)');
  insAudit.run(users.super1, lab1, 'lab_admin_grant', 'user', users.admin1, `实验室 ${lab1}`, nowISO());
  insAudit.run(users.teacher1, null, 'lab_application_create', 'lab_application', app1, '软件测试实验室', nowISO());
  insAudit.run(users.teacher1, lab1, 'reservation_create', 'reservation', resPending1, '教师代学生班级申请', nowISO());
  insAudit.run(users.admin1, lab1, 'reservation_review', 'reservation', resApproved1, 'approve', nowISO());
  insAudit.run(users.teacher1, lab1, 'borrowing_create', 'borrowing', borPending1, '电子实验测量', nowISO());
  insAudit.run(users.dean1, lab2, 'borrowing_approve', 'borrowing', borDeliver, '审批通过并预留', nowISO());
  insAudit.run(users.admin1, lab1, 'borrowing_deliver', 'borrowing', borUsing, '完好交付', nowISO());

  console.log('seed done. labs:', lab1, lab2, lab3, lab4, lab5, 'users:', users);
  console.log('pending lab applications:', app1, app2, app3, 'pending borrowings:', borPending1, borPending2, borPending3);
}
if (require.main === module) seed();
module.exports = { seed };
