#!/usr/bin/env bash
# One browser script in the throwaway database of .github/workflows/browser.yml. Needs DB_URL and FORMS_PASSWORD.
#   e2e/ci_run.sh seed <script>   before the app starts
#   e2e/ci_run.sh run <script>
set -euo pipefail
step=$1 script=$2
sql() { psql "$DB_URL" -q -v ON_ERROR_STOP=1 "$@" > /dev/null; }
# The statements of test_accounts.sql that follow the comment starting with $1, up to the next blank line.
block() { awk -v start="$1" 'index($0, start) == 1 {on = 1} on && $0 == "" {exit} on' e2e/test_accounts.sql | sql; }

if [ "$step" = seed ]; then
  if [ "$script" = safety ]; then
    sql -v password="$FORMS_PASSWORD" -f e2e/ci_seed.sql
    exit
  fi
  if [ "$script" = admin ]; then
    sql -v password="$FORMS_PASSWORD" -f e2e/ci_seed.sql
    sql -v password="$FORMS_PASSWORD" -f e2e/admin_seed.sql
    exit
  fi
  sql -v password="$FORMS_PASSWORD" -f e2e/ci_seed_all.sql
  case $script in
    groups | verify) block "-- BEFORE e2e/groups.py" ;;
    events) block "-- BEFORE e2e/events.py" ;;
    loop) block "-- BEFORE e2e/loop.py" ;;
    ui_audit)
      sql -f supabase/demo/demo_data.sql
      sql -c "update public.profiles set role = 'admin' where full_name = 'Ayesha Audit'"
      ;;
    uat)
      for f in demo_data demo_data_more demo_directory demo_events; do sql -f "supabase/demo/$f.sql"; done
      sql -c "update public.profiles set role = 'admin' where full_name = 'Tmp Mentor'"
      sed "s/select 'CHANGE-ME'::text as word/select '$FORMS_PASSWORD'::text as word/" docs/uat/accounts_setup.sql | sql
      ;;
    filters)
      sql -f supabase/demo/demo_data.sql
      sql -f supabase/demo/demo_data_more.sql
      ;;
  esac
  exit
fi

export NAMES_EMAIL=tmp-forms-2@example.com NAMES_PASSWORD="$FORMS_PASSWORD"
export FILTERS_EMAIL=tmp-forms-2@example.com FILTERS_PASSWORD="$FORMS_PASSWORD"
case $script in
  forms)
    python e2e/forms.py main
    sql <<'SQL'
alter table public.sessions disable trigger sessions_before_update;
update public.sessions set starts_at = now() - interval '2 hours', status = 'completed', outcome_at = now()
 where mentor_id = 'e2ef4000-0000-4000-8000-000000000001';
alter table public.sessions enable trigger sessions_before_update;
SQL
    python e2e/forms.py feedback
    ;;
  mentorship)
    # The script stops twice for the SQL in its first lines.
    python -u e2e/mentorship.py > mentorship.log 2>&1 &
    pid=$!
    while kill -0 "$pid" 2> /dev/null; do
      if grep -q "NEED_SQL expiry" mentorship.log && [ ! -e .expiry ]; then
        touch .expiry
        sql -c "update public.mentorship_requests set expires_at = now() - interval '1 minute' where status = 'pending'" -c "select private.expire_requests()"
        touch e2e/expiry.done
      fi
      if grep -q "NEED_SQL session" mentorship.log && [ ! -e .session ]; then
        touch .session
        sql -c "alter table public.sessions disable trigger sessions_before_update" \
          -c "update public.sessions set starts_at = now() - interval '2 hours' where status = 'scheduled'" \
          -c "alter table public.sessions enable trigger sessions_before_update"
        touch e2e/session.done
      fi
      sleep 2
    done
    code=0
    wait "$pid" || code=$?
    cat mentorship.log
    exit "$code"
    ;;
  ui_audit) python e2e/ui_audit.py --admin ;;
  uat)
    python e2e/uat.py
    sql -f docs/uat/accounts_cleanup.sql
    left=$(psql "$DB_URL" -tAc "select (select count(*) from auth.users where email like 'uat-%') + (select count(*) from auth.users where email like '%@demo.invalid' and encrypted_password <> '') + (select count(*) from public.mentor_slots s where s.status in ('held', 'booked') and s.starts_at > now() and not exists (select 1 from public.mentorship_requests r where r.slot_id = s.id and r.status in ('pending', 'accepted')))")
    echo "left after the cleanup: $left"
    [ "$left" = 0 ]
    ;;
  *) python "e2e/$script.py" ;;
esac
