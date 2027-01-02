#!/bin/sh
# اختبار محلي على PostgreSQL (بدون Supabase). PSQL="psql -h ... -U ..." 
set -e; D=$(dirname "$0"); PSQL=${PSQL:-psql}
$PSQL -q -d postgres -c 'drop database if exists mltest' -c 'create database mltest'
$PSQL -q -d postgres -c 'drop role if exists anon, authenticated, service_role'
$PSQL -q -v ON_ERROR_STOP=1 -d mltest -f "$D/mock_auth.sql" -f "$D/../migrations/001_init.sql" -f "$D/../migrations/002_sync.sql" -f "$D/../migrations/003_quizzes.sql" -f "$D/../migrations/003_quizzes.sql" -f "$D/../migrations/004_plans.sql" -f "$D/../migrations/004_plans.sql" -f "$D/../migrations/005_xp.sql" -f "$D/../migrations/005_xp.sql" -f "$D/../migrations/006_badges.sql" -f "$D/../migrations/006_badges.sql" -f "$D/../migrations/007_challenges.sql" -f "$D/../migrations/007_challenges.sql" -f "$D/../migrations/008_leaderboard.sql" -f "$D/../migrations/008_leaderboard.sql" -f "$D/../migrations/009_revision.sql" -f "$D/../migrations/009_revision.sql" -f "$D/../migrations/010_smart_challenges.sql" -f "$D/../migrations/010_smart_challenges.sql" -f "$D/../migrations/007_challenges.sql" -f "$D/../migrations/008_leaderboard.sql" -f "$D/../migrations/009_revision.sql" -f "$D/../migrations/010_smart_challenges.sql" -f "$D/../migrations/011_question_bank.sql" -f "$D/../migrations/011_question_bank.sql"
$PSQL -tA -d mltest -f "$D/rls_test.sql"
$PSQL -q -d postgres -c 'drop database mltest'
