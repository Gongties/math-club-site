-- ศึกซิกมาราธอนครั้งที่ 1 (/sigmarathon1/): ให้ระบบใช้อันดับที่เกมส่งมา (place) ตรง ๆ
-- ทำไม: ในเกมนี้ 2 คนเล่นเครื่องเดียวกันได้ (เล่นคู่) คู่ต้องนับเป็นคนเดียวในการจัดอันดับ
--       เช่น คู่ได้อันดับ 7 ทั้งคู่ คนถัดไปต้องได้อันดับ 8 (ไม่ใช่ 9) และอันดับที่เกมคิดรวมไทเบรกของแต่ละมินิเกมแล้ว
--       เดิมระบบนับอันดับใหม่ด้วย rank() จากค่า place ทำให้คู่ถูกนับเป็น 2 คน
-- เปลี่ยนอย่างเดียว: ในการคิดอันดับของสัปดาห์ ถ้าแถวไหนมี place ใช้ place นั้นเป็นอันดับเลย ถ้าไม่มี (Mathmory, Calcu เดิม)
--       ยังจัดอันดับจากคะแนนแบบเดิม  เกมเดิมที่ส่ง place (Logic over Luck) ส่งอันดับแบบ 1, 1, 3 อยู่แล้ว ผลจึงเหมือนเดิม
-- วิธีใช้: Supabase > SQL Editor วางไฟล์นี้ทั้งไฟล์แล้วกด Run (รันซ้ำได้) ต้องรันหลัง supabase-new-year.sql
--       ถ้าภายหลังรัน supabase-new-year.sql ซ้ำ ให้รันไฟล์นี้อีกครั้ง

create or replace function public.admin_submit_game(p_pass text, p_week int, p_run text, p_items jsonb)
returns json
language plpgsql security definer set search_path = public as $$
declare
  v_kind text;
  v_run text := btrim(coalesce(p_run, ''));
  it jsonb;
  sid text;
  v_score numeric;
  v_place int;
  v_nick text;
  st students%rowtype;
  v_id bigint;
  v_saved int := 0;
  v_invalid int := 0;
  v_bad_nick int := 0;
  v_unknown text[] := '{}';
  v_rounds int;
begin
  if not _admin_ok(p_pass) then return json_build_object('r', 'forbidden'); end if;
  if p_week is null or p_week < 1 or v_run = '' or char_length(v_run) > 60
     or p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 300 then
    return json_build_object('r', 'invalid');
  end if;

  select kind into v_kind from weeks where week = p_week;
  if v_kind is distinct from 'game' then return json_build_object('r', 'not_game_week'); end if;

  -- อันดับที่ครูกรอกเองในหน้าแอดมิน (คนที่ยังไม่มีผลจากเกม) ห้ามเขียนทับ
  if exists (
    select 1 from game_ranks gr join checkins c on c.id = gr.checkin_id
    where gr.week = p_week
      and not exists (select 1 from game_results r where r.week = p_week and r.student_id = c.student_id)
  ) then
    return json_build_object('r', 'has_manual_ranks');
  end if;

  for it in select * from jsonb_array_elements(p_items) loop
    sid := it ->> 'student_id';
    begin v_score := (it ->> 'score')::numeric; exception when others then v_score := null; end;
    v_place := null;
    if it ? 'place' and jsonb_typeof(it -> 'place') <> 'null' then
      begin v_place := (it ->> 'place')::int; exception when others then v_place := -1; end;
      if v_place is null or v_place < 1 or v_place > 1000 then v_invalid := v_invalid + 1; continue; end if;
    end if;
    if sid is null or sid !~ '^[0-9]{5}$' or v_score is null or v_score < -100000 or v_score > 100000 then
      v_invalid := v_invalid + 1; continue;
    end if;

    select * into st from students where student_id = sid and not alumni;   -- ศิษย์เก่าไม่นับ (ขึ้นในรายการไม่พบ)
    if not found then v_unknown := v_unknown || sid; continue; end if;

    v_nick := nullif(btrim(coalesce(it ->> 'nick', '')), '');
    if v_nick is not null and (char_length(v_nick) > 20 or not _nick_ok(v_nick)) then
      v_nick := null; v_bad_nick := v_bad_nick + 1;
    end if;

    -- เช็กชื่อให้ (ถ้ามีแถวของสัปดาห์นี้อยู่แล้วใช้แถวเดิม)
    insert into checkins (week, student_name, grade, room, number, nickname, solver_id, solved_at, student_id)
    values (p_week, btrim(st.first_name) || ' ' || btrim(st.last_name), st.grade, st.room, st.number, v_nick, null, null, sid)
    on conflict do nothing;
    select id into v_id from checkins where week = p_week and student_id = sid;
    if v_id is null then   -- แถวเก่าที่ไม่มีเลขประจำตัวแต่ชั้น/ห้อง/เลขที่ตรงกัน
      update checkins set student_id = sid
      where id = (select id from checkins where week = p_week and grade = st.grade and room = st.room
                  and number = st.number and student_id is null limit 1)
      returning id into v_id;
    end if;
    if v_id is null then v_invalid := v_invalid + 1; continue; end if;

    if v_nick is not null then
      update checkins set nickname = v_nick where id = v_id;
      update students set nickname = v_nick where student_id = sid;
    end if;

    insert into game_results (week, student_id, run_id, score, place) values (p_week, sid, v_run, v_score, v_place)
    on conflict (week, student_id, run_id) do update set score = excluded.score, place = excluded.place;
    v_saved := v_saved + 1;
  end loop;

  if v_saved > 0 then
    -- อันดับของสัปดาห์: ในแต่ละรอบใช้อันดับที่เกมส่งมา (place) ตรง ๆ ถ้าไม่มีจัดอันดับจากคะแนนในเกม แปลงเป็นคะแนนชมรม (อันดับ 1 = 10, อื่น ๆ = max(1, 10 - อันดับ))
    -- แล้วรวมคะแนนชมรมของทุกรอบ จัดอันดับสัปดาห์จากผลรวมนี้ (เท่ากันได้อันดับร่วม) รอบที่ไม่ได้เล่นได้ 0 ของรอบนั้น
    delete from game_ranks where week = p_week;
    insert into game_ranks (week, rank, checkin_id)
    select p_week, (rank() over (order by t.total desc))::int, c.id
    from (
      select student_id, sum(case when r = 1 then 10 else greatest(1, 10 - r) end) as total
      from (
        select student_id, coalesce(place, rank() over (partition by run_id order by -score)::int) as r   -- มี place = ใช้อันดับที่เกมส่งมา
        from game_results where week = p_week
      ) x group by student_id
    ) t
    join checkins c on c.week = p_week and c.student_id = t.student_id;
  end if;

  select count(distinct run_id) into v_rounds from game_results where week = p_week;
  return json_build_object('r', 'ok', 'saved', v_saved, 'rounds', v_rounds,
                           'unknown', to_json(v_unknown), 'invalid', v_invalid, 'bad_nick', v_bad_nick);
end $$;

revoke all on function public.admin_submit_game(text, int, text, jsonb) from public;
grant execute on function public.admin_submit_game(text, int, text, jsonb) to anon, authenticated;
