#!/bin/bash
# Signs in, sends one sale twice, reads it back. Needs `npm run dev` running.
set -e
B=${1:-http://localhost:3000}/api
J='content-type: application/json'
P='"phone":"0200000001"'
TOKEN=$(curl -sf -H "$J" -d "{$P,\"code\":\"123456\"}" $B/auth/verify | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')
SALE="{\"id\":\"proof-$(date +%s)\",\"soldAt\":$(date +%s)000,\"payment\":\"cash\",\"totalGHS\":7.5,\"lines\":[{\"itemKey\":\"q:1\",\"name\":\"Milk\",\"quantity\":3,\"unitPriceGHS\":2.5}]}"
for n in 1 2; do curl -s -H "$J" -H "authorization: Bearer $TOKEN" -d "$SALE" $B/shop/sales; echo; done
curl -s -H "authorization: Bearer $TOKEN" $B/shop/sales; echo
ID=$(node -pe 'JSON.parse(process.argv[1]).id' "$SALE")
curl -s -H "$J" -H "authorization: Bearer $TOKEN" -d "{\"saleId\":\"$ID\",\"at\":$(date +%s)000,\"reason\":\"test\"}" $B/shop/sales/void; echo
curl -s -H "authorization: Bearer $TOKEN" $B/shop/sales; echo
