-- ตรวจ admin_set_nick (supabase-admin-nick.sql) ทุกอย่างถูกย้อนกลับท้ายไฟล์ ไม่กระทบการทดสอบอื่น
begin;
do $$
declare j json; rows json; pts int;
begin
  if (admin_set_nick('wrong', '10001', 'x')->>'r') <> 'forbidden' then raise exception 'ไม่ตรวจรหัส'; end if;
  if (admin_set_nick('testpass', '1234', 'x')->>'r') <> 'invalid' then raise exception 'เลขไม่ครบผ่าน'; end if;
  if (admin_set_nick('testpass', '10001', repeat('ก', 21))->>'r') <> 'invalid' then raise exception 'ชื่อยาวเกินผ่าน'; end if;
  if (admin_set_nick('testpass', '10001', 'ควย')->>'r') <> 'bad_nick' then raise exception 'ตัวกรองไม่ทำงาน'; end if;
  if (admin_set_nick('testpass', '99999', 'x')->>'r') <> 'unknown_student' then raise exception 'เลขไม่มีผ่าน'; end if;
  -- เปลี่ยนชื่อ: กระดานใช้ชื่อใหม่ คะแนนเท่าเดิม
  j := admin_set_nick('testpass', '10001', '  เอใหม่ ');
  if j->>'r' <> 'ok' or j->>'nick' <> 'เอใหม่' then raise exception 'เปลี่ยนชื่อไม่สำเร็จ %', j; end if;
  rows := get_leaderboard_weeks()->'rows';
  if not exists (select 1 from json_array_elements(rows) x where x->>'nick' = 'เอใหม่' and (x->>'points')::int = 26) then raise exception 'กระดานไม่ใช้ชื่อใหม่'; end if;
  if exists (select 1 from json_array_elements(rows) x where x->>'nick' = 'เอ') then raise exception 'ชื่อเก่ายังอยู่'; end if;
  -- ล้างชื่อ: 10004 มีแถวเก่าที่ไม่มีเลขประจำตัว (จับคู่ด้วยชั้น/ห้อง/เลขที่) ต้องหายจากกระดานจริง
  if not exists (select 1 from json_array_elements(get_leaderboard_weeks()->'rows') x where x->>'nick' = 'ดี') then raise exception 'ข้อมูลตั้งต้น ดี ไม่อยู่บนกระดาน'; end if;
  pts := (my_scores('10004')->>'points')::int;
  j := admin_set_nick('testpass', '10004', '   ');
  if j->>'r' <> 'ok' or (j->>'nick') is not null then raise exception 'ล้างชื่อไม่สำเร็จ %', j; end if;
  if exists (select 1 from json_array_elements(get_leaderboard_weeks()->'rows') x where x->>'nick' = 'ดี') then raise exception 'ล้างแล้วชื่อเก่ายังโผล่'; end if;
  if (my_scores('10004')->>'points')::int is distinct from pts or pts is null then raise exception 'ล้างชื่อแล้วคะแนนเปลี่ยน %', my_scores('10004'); end if;
  if (select nickname from checkins where week = 2 and student_name = 'นอก รายชื่อ') <> 'นอก' then raise exception 'ล้างชื่อคนอื่นด้วย'; end if;
  if (select count(*) from json_array_elements(admin_attendance('testpass')->'rows') x where x->>'sid' = '10004' and x->>'nick' is null) <> 1 then raise exception 'ตารางการเข้าร่วมยังมีชื่อ'; end if;
  raise notice 'admin-nick checks: ผ่านทั้งหมด';
end $$;
rollback;
