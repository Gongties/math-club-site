-- ครูแก้ชื่อเล่นบนกระดานอันดับจากหน้าแอดมิน (ปุ่ม "แก้" ในตารางสรุปการเข้าร่วม)
-- วางใน Supabase > SQL Editor แล้วกด Run (รันซ้ำได้ ไม่ลบข้อมูลเดิม ไม่แตะฟังก์ชันอื่น)
-- ต้องมีฟังก์ชัน _admin_ok และ _nick_ok อยู่แล้ว (มีในฐานข้อมูลจริงแล้ว)
-- (ไฟล์นี้ไม่มีรายชื่อนักเรียน ห้ามเอาชื่อจริงขึ้น GitHub)
--
-- admin_set_nick(รหัสแอดมิน, เลขประจำตัว, ชื่อเล่นใหม่) คืน json {r, nick}
--   r = ok | forbidden (รหัสผิด) | invalid (เลขไม่ครบ 5 หลัก หรือชื่อยาวเกิน 20 ตัวอักษร)
--       | unknown_student (ไม่มีเลขนี้ในรายชื่อ) | bad_nick (ไม่ผ่านตัวกรองคำหยาบ)
--   ใส่ชื่อ: เปลี่ยน students.nickname ซึ่งเป็นชื่อที่กระดานอันดับใช้
--   ชื่อว่าง (ล้างชื่อ): ล้าง students.nickname และชื่อเล่นในแถวเช็กชื่อเก่าทุกสัปดาห์ของคนนั้น
--     เพราะถ้าล้างแค่ students กระดานจะดึงชื่อจากการเช็กชื่อครั้งแรกมาแสดงแทน
--     ผล: คนนั้นหายจากกระดานอันดับ (คะแนนยังอยู่) จนกว่าจะใส่ชื่อเล่นใหม่ตอนเช็กชื่อหรือตอนเล่นเกม
-- ข้อควรรู้: ถ้านักเรียนใส่ชื่อเล่นใหม่ตอนเช็กชื่อหรือตอนเล่นเกมทีหลัง ชื่อนั้นจะแทนชื่อที่ครูแก้ (ชื่อล่าสุดชนะ)

create or replace function public.admin_set_nick(p_pass text, p_student text, p_nick text) returns json
language plpgsql security definer set search_path = public as $$
declare
  st students%rowtype;
  v_nick text := nullif(btrim(coalesce(p_nick, '')), '');
begin
  if not _admin_ok(p_pass) then return json_build_object('r', 'forbidden'); end if;
  if p_student is null or p_student !~ '^[0-9]{5}$' then return json_build_object('r', 'invalid'); end if;
  if v_nick is not null and char_length(v_nick) > 20 then return json_build_object('r', 'invalid'); end if;
  if v_nick is not null and not _nick_ok(v_nick) then return json_build_object('r', 'bad_nick'); end if;

  select * into st from students where student_id = p_student;
  if not found then return json_build_object('r', 'unknown_student'); end if;

  update students set nickname = v_nick where student_id = p_student;
  if v_nick is null then
    -- แถวเช็กชื่อของคนนี้: มีเลขประจำตัว หรือแถวเก่าที่ไม่มีเลขแต่ชั้น/ห้อง/เลขที่ตรงกัน (แบบเดียวกับที่กระดานจับคู่)
    update checkins set nickname = null
    where student_id = p_student
       or (student_id is null and grade = st.grade and room = st.room and number = st.number);
  end if;
  return json_build_object('r', 'ok', 'nick', v_nick);
end $$;

revoke all on function public.admin_set_nick(text, text, text) from public;
grant execute on function public.admin_set_nick(text, text, text) to anon, authenticated;
