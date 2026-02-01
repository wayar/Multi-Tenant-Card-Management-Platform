#!/bin/bash
# 1. Register Platform Admin
echo "1. Registering Platform Admin..."
curl -X POST http://localhost:3000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@platform.com",
    "password": "Admin123!",
    "fullName": "Platform Admin",
    "role": "PLATFORM_ADMIN"
  }'
# 2. Login as Platform Admin
echo "\n2. Logging in..."
LOGIN_RESPONSE=$(curl -s -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@platform.com",
    "password": "Admin123!"
  }')
TOKEN=$(echo $LOGIN_RESPONSE | jq -r '.accessToken')
echo "Token: $TOKEN"
# 3. Create Company
echo "\n3. Creating company..."
COMPANY_RESPONSE=$(curl -s -X POST http://localhost:3000/api/v1/companies \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Acme Corp",
    "contactEmail": "admin@acme.com",
    "initialBalance": 10000.00
  }')
COMPANY_ID=$(echo $COMPANY_RESPONSE | jq -r '.id')
echo "Company ID: $COMPANY_ID"
# 4. Register Company Admin
echo "\n4. Registering Company Admin..."
curl -X POST http://localhost:3000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d "{
    \"email\": \"admin@acme.com\",
    \"password\": \"Admin123!\",
    \"fullName\": \"Company Admin\",
    \"role\": \"COMPANY_ADMIN\",
    \"companyId\": \"$COMPANY_ID\"
  }"
# 5. Register Member
echo "\n5. Registering Member..."
USER_RESPONSE=$(curl -s -X POST http://localhost:3000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d "{
    \"email\": \"member@acme.com\",
    \"password\": \"Member123!\",
    \"fullName\": \"John Doe\",
    \"role\": \"MEMBER\",
    \"companyId\": \"$COMPANY_ID\"
  }")
USER_ID=$(echo $USER_RESPONSE | jq -r '.user.id')
echo "User ID: $USER_ID"
# 6. Login as Company Admin
echo "\n6. Logging in as Company Admin..."
ADMIN_LOGIN=$(curl -s -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@acme.com",
    "password": "Admin123!"
  }')
ADMIN_TOKEN=$(echo $ADMIN_LOGIN | jq -r '.accessToken')
# 7. Issue Card
echo "\n7. Issuing card..."
CARD_RESPONSE=$(curl -s -X POST http://localhost:3000/api/v1/cards \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{
    \"userId\": \"$USER_ID\",
    \"dailyLimit\": 500.00,
    \"monthlyLimit\": 5000.00
  }")
CARD_NUMBER=$(echo $CARD_RESPONSE | jq -r '.cardNumber')
echo "Card Number: $CARD_NUMBER"
# 8. Process Transaction (as Merchant)
echo "\n8. Processing transaction..."
curl -X POST http://localhost:3000/api/v1/webhooks/transaction \
  -H "Content-Type: application/json" \
  -H "X-Merchant-Token: test-token" \
  -d "{
    \"cardNumber\": \"$CARD_NUMBER\",
    \"amount\": 50.00,
    \"transactionType\": \"PURCHASE\",
    \"description\": \"Test purchase\"
  }"
# 9. View Transactions
echo "\n9. Viewing transactions..."
curl -X GET http://localhost:3000/api/v1/transactions \
  -H "Authorization: Bearer $ADMIN_TOKEN"
# 10. Check Company Balance
echo "\n10. Checking company balance..."
curl -X GET http://localhost:3000/api/v1/companies/$COMPANY_ID \
  -H "Authorization: Bearer $ADMIN_TOKEN"
echo "\n\nWorkflow completed!"