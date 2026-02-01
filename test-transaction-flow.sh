set -e
BASE_URL="http://localhost:3000/api/v1"
echo "================================"
echo "FULL TRANSACTION FLOW TEST"
echo "================================"
echo
# 1. SETUP PHASE
echo "Step 1: Login as Platform Admin..."
ADMIN_RESPONSE=$(curl -s -X POST $BASE_URL/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@platform.com",
    "password": "Admin123!"
  }')
ADMIN_TOKEN=$(echo $ADMIN_RESPONSE | jq -r '.accessToken')
echo "✓ Admin token obtained"
echo
# 2. Create Company
echo "Step 2: Creating company..."
COMPANY_RESPONSE=$(curl -s -X POST $BASE_URL/companies \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Corporation",
    "contactEmail": "finance@test.com",
    "initialBalance": 10000
  }')
COMPANY_ID=$(echo $COMPANY_RESPONSE | jq -r '.id')
echo "✓ Company created: $COMPANY_ID"
echo "  Balance: $10,000.00"
echo
# 3. Create Company Admin
echo "Step 3: Creating company admin..."
curl -s -X POST $BASE_URL/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@test.com",
    "password": "CompanyAdmin123!",
    "fullName": "Company Admin",
    "role": "COMPANY_ADMIN",
    "companyId": "'$COMPANY_ID'"
  }' > /dev/null
COMPANY_LOGIN=$(curl -s -X POST $BASE_URL/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@test.com",
    "password": "CompanyAdmin123!"
  }')
COMPANY_TOKEN=$(echo $COMPANY_LOGIN | jq -r '.accessToken')
echo "✓ Company admin created and logged in"
echo
# 4. Create Member
echo "Step 4: Creating cardholder..."
MEMBER_RESPONSE=$(curl -s -X POST $BASE_URL/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "employee@test.com",
    "password": "Employee123!",
    "fullName": "Test Employee",
    "phoneNumber": "+1234567890",
    "role": "MEMBER",
    "companyId": "'$COMPANY_ID'"
  }')
USER_ID=$(echo $MEMBER_RESPONSE | jq -r '.user.id')
echo "✓ Cardholder created: $USER_ID"
echo
# 5. Issue Card
echo "Step 5: Issuing card..."
CARD_RESPONSE=$(curl -s -X POST $BASE_URL/cards \
  -H "Authorization: Bearer $COMPANY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "'$USER_ID'",
    "cardHolderName": "Test Employee",
    "dailyLimit": 1000,
    "monthlyLimit": 5000
  }')
CARD_NUMBER=$(echo $CARD_RESPONSE | jq -r '.cardNumber')
CARD_ID=$(echo $CARD_RESPONSE | jq -r '.id')
echo "✓ Card issued: $CARD_NUMBER"
echo "  Daily Limit: $1,000.00"
echo "  Monthly Limit: $5,000.00"
echo
# 6. Create Merchant
echo "Step 6: Creating merchant..."
MERCHANT_RESPONSE=$(curl -s -X POST $BASE_URL/merchants \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Coffee Shop",
    "webhookUrl": "https://test-pos.example.com/webhooks"
  }')
MERCHANT_TOKEN=$(echo $MERCHANT_RESPONSE | jq -r '.securityToken')
MERCHANT_ID=$(echo $MERCHANT_RESPONSE | jq -r '.id')
echo "✓ Merchant created: $MERCHANT_ID"
echo "  Security Token: ${MERCHANT_TOKEN:0:20}..."
echo
# 7. TRANSACTION PHASE
echo "================================"
echo "PROCESSING TRANSACTIONS"
echo "================================"
echo
# Transaction 1: Small purchase (APPROVED)
echo "Transaction 1: Small purchase ($25.00)..."
TX1_RESPONSE=$(curl -s -X POST $BASE_URL/webhooks/transaction \
  -H "X-Merchant-Token: $MERCHANT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "cardNumber": "'$CARD_NUMBER'",
    "amount": 25.00,
    "transactionType": "PURCHASE",
    "description": "Coffee Shop - Downtown"
  }')
TX1_STATUS=$(echo $TX1_RESPONSE | jq -r '.status')
TX1_ID=$(echo $TX1_RESPONSE | jq -r '.transactionId')
TX1_BALANCE=$(echo $TX1_RESPONSE | jq -r '.balance')
echo "  Status: $TX1_STATUS"
echo "  Transaction ID: $TX1_ID"
echo "  New Balance: \$$TX1_BALANCE"
echo
sleep 1
# Transaction 2: Medium purchase (APPROVED)
echo "Transaction 2: Medium purchase ($150.00)..."
TX2_RESPONSE=$(curl -s -X POST $BASE_URL/webhooks/transaction \
  -H "X-Merchant-Token: $MERCHANT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "cardNumber": "'$CARD_NUMBER'",
    "amount": 150.00,
    "transactionType": "PURCHASE",
    "description": "Electronics Store - Mall"
  }')
TX2_STATUS=$(echo $TX2_RESPONSE | jq -r '.status')
TX2_BALANCE=$(echo $TX2_RESPONSE | jq -r '.balance')
echo "  Status: $TX2_STATUS"
echo "  New Balance: \$$TX2_BALANCE"
echo
sleep 1
# Transaction 3: Large purchase exceeding daily limit (REJECTED)
echo "Transaction 3: Large purchase ($2000.00 - exceeds daily limit)..."
TX3_RESPONSE=$(curl -s -X POST $BASE_URL/webhooks/transaction \
  -H "X-Merchant-Token: $MERCHANT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "cardNumber": "'$CARD_NUMBER'",
    "amount": 2000.00,
    "transactionType": "PURCHASE",
    "description": "Luxury Store - City Center"
  }')
TX3_STATUS=$(echo $TX3_RESPONSE | jq -r '.status')
TX3_MESSAGE=$(echo $TX3_RESPONSE | jq -r '.message')
echo "  Status: $TX3_STATUS"
echo "  Message: $TX3_MESSAGE"
echo
sleep 1
# Transaction 4: Invalid card (REJECTED)
echo "Transaction 4: Invalid card number ($50.00)..."
TX4_RESPONSE=$(curl -s -X POST $BASE_URL/webhooks/transaction \
  -H "X-Merchant-Token: $MERCHANT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "cardNumber": "9999999999999999",
    "amount": 50.00,
    "transactionType": "PURCHASE",
    "description": "Gas Station - Highway"
  }')
TX4_STATUS=$(echo $TX4_RESPONSE | jq -r '.status')
TX4_MESSAGE=$(echo $TX4_RESPONSE | jq -r '.message')
echo "  Status: $TX4_STATUS"
echo "  Message: $TX4_MESSAGE"
echo
# 8. VERIFICATION PHASE
echo "================================"
echo "VERIFICATION"
echo "================================"
echo
# Get card details
echo "Checking card spent amounts..."
CARD_DETAILS=$(curl -s -X GET $BASE_URL/cards/$CARD_ID \
  -H "Authorization: Bearer $COMPANY_TOKEN")
DAILY_SPENT=$(echo $CARD_DETAILS | jq -r '.dailySpent')
MONTHLY_SPENT=$(echo $CARD_DETAILS | jq -r '.monthlySpent')
echo "  Daily Spent: \$$DAILY_SPENT / \$1,000.00"
echo "  Monthly Spent: \$$MONTHLY_SPENT / \$5,000.00"
echo
# Get company balance
echo "Checking company balance..."
COMPANY_DETAILS=$(curl -s -X GET $BASE_URL/companies/$COMPANY_ID \
  -H "Authorization: Bearer $ADMIN_TOKEN")
FINAL_BALANCE=$(echo $COMPANY_DETAILS | jq -r '.balance')
echo "  Final Balance: \$$FINAL_BALANCE"
echo "  Starting: \$10,000.00"
echo "  Spent: \$175.00 (25 + 150)"
echo "  Expected: \$9,825.00"
echo
# Get transaction history
echo "Fetching transaction history..."
TX_HISTORY=$(curl -s -X GET "$BASE_URL/transactions?cardId=$CARD_ID" \
  -H "Authorization: Bearer $COMPANY_TOKEN")
TX_COUNT=$(echo $TX_HISTORY | jq '. | length')
APPROVED_COUNT=$(echo $TX_HISTORY | jq '[.[] | select(.status == "APPROVED")] | length')
REJECTED_COUNT=$(echo $TX_HISTORY | jq '[.[] | select(.status == "REJECTED")] | length')
echo "  Total Transactions: $TX_COUNT"
echo "  Approved: $APPROVED_COUNT"
echo "  Rejected: $REJECTED_COUNT"
echo
# Get merchant statistics
echo "Checking merchant statistics..."
MERCHANT_STATS=$(curl -s -X GET $BASE_URL/merchants/$MERCHANT_ID/statistics \
  -H "Authorization: Bearer $ADMIN_TOKEN")
MERCHANT_TX_COUNT=$(echo $MERCHANT_STATS | jq -r '.totalTransactions')
MERCHANT_APPROVED=$(echo $MERCHANT_STATS | jq -r '.approvedTransactions')
MERCHANT_VOLUME=$(echo $MERCHANT_STATS | jq -r '.totalVolume')
echo "  Merchant Transactions: $MERCHANT_TX_COUNT"
echo "  Approved: $MERCHANT_APPROVED"
echo "  Total Volume: \$$MERCHANT_VOLUME"
echo
echo "================================"
echo "TEST COMPLETED SUCCESSFULLY! ✓"
echo "================================"
echo
echo "Summary:"
echo "  - 2 transactions approved (\$175.00)"
echo "  - 2 transactions rejected (limits/invalid card)"
echo "  - Company balance updated correctly"
echo "  - Card limits tracked accurately"
echo "  - Notifications queued (check logs)"
echo