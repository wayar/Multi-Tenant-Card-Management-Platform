# Multi-Tenant Card Management System - Documentation

Complete documentation for a multi-tenant B2B SaaS platform that enables companies to manage prepaid cards for their employees/members.

## 📁 Files in This Project

### Use Case Diagrams
1. **credit-card-system-usecase.puml** - PlantUML use case diagram (detailed)
2. **credit-card-system-usecase-simple.puml** - PlantUML use case diagram (simplified, better for small screens)
3. **usecase-diagram.mmd** - Mermaid use case diagram
4. **credit-card-system-usecase.md** - Complete system documentation

### Reference Documentation
5. **error-codes.md** - Error codes reference with examples
6. **README.md** - This file

## 🎨 How to View the Diagrams

### Option 1: View PlantUML Diagram Online (Easiest)

The PlantUML diagrams have been configured to work without requiring Graphviz installation. We provide two versions:

- **credit-card-system-usecase.puml** - Detailed diagram with all use cases
- **credit-card-system-usecase-simple.puml** - Simplified version (recommended for small screens)

**Method A: PlantUML Web Server**
1. Go to http://www.plantuml.com/plantuml/uml/
2. Copy the contents of either `.puml` file
3. Paste into the text area
4. Click "Submit" to render

💡 **Tip**: Start with the simplified version if you see any layout issues!

**Method B: VS Code Extension**
1. Install the "PlantUML" extension in VS Code
2. Open either `.puml` file
3. Press `Alt+D` (or `Option+D` on Mac) to preview

### Option 2: View Mermaid Diagram

The Mermaid diagram can be viewed in several ways:

**Method A: GitHub**
- Push the file to GitHub and view it directly (GitHub renders Mermaid)

**Method B: Mermaid Live Editor**
1. Go to https://mermaid.live/
2. Copy the contents of `usecase-diagram.mmd`
3. Paste into the editor

**Method C: VS Code Extension**
1. Install "Markdown Preview Mermaid Support" extension
2. View the diagram in any markdown file that includes it

### Option 3: Install Graphviz (For Local PlantUML Rendering)

If you want to render PlantUML diagrams locally, you can install Graphviz:

**macOS:**
```bash
# Using Homebrew (recommended)
brew install graphviz

# Or using MacPorts
sudo port install graphviz
```

**Linux (Ubuntu/Debian):**
```bash
sudo apt-get install graphviz
```

**Windows:**
- Download from https://graphviz.org/download/
- Or use Chocolatey: `choco install graphviz`

After installation, verify:
```bash
dot -V
```

## 📖 Documentation Structure

### Main Documentation (credit-card-system-usecase.md)

1. **System Overview** - Multi-tenant architecture explanation
2. **Actors** - 5 user roles (Platform Admin, Company Admin, Agent, Member, Merchant)
3. **Use Cases by Actor** - Detailed permissions and capabilities
4. **Transaction Flow** - Complete transaction processing workflow
5. **Key Features**
   - Multi-tenant architecture
   - Role-based access control
   - Security measures
   - Real-time balance management
   - Spending controls
   - Concurrent transaction handling
6. **System Requirements** - Functional and non-functional requirements
7. **Data Integrity Measures** - Balance accuracy and data isolation
8. **API Endpoints** - Complete REST API specification
9. **Data Model** - Database schema with relationships
10. **Error Handling & Logging** - Complete error codes and logging strategy

### Error Codes Reference (error-codes.md)

- Complete list of error codes with HTTP status codes
- Error response examples in JSON
- Client implementation examples (TypeScript, Python)
- Best practices for error handling

## 🏗️ System Architecture

### Multi-Tenant Structure
```
Platform
├── Company A (Balance Pool: $10,000)
│   ├── Card 1 (Member: John) → Daily: $500, Monthly: $5,000
│   ├── Card 2 (Member: Jane) → Daily: $300, Monthly: $3,000
│   └── Card 3 (Member: Bob) → Daily: $200, Monthly: $2,000
├── Company B (Balance Pool: $20,000)
│   ├── Card 4 (Member: Alice) → Daily: $1,000, Monthly: $10,000
│   └── Card 5 (Member: Charlie) → Daily: $500, Monthly: $5,000
└── Company C (Balance Pool: $50,000)
    └── ... more cards
```

### Transaction Flow
1. Merchant sends transaction via webhook
2. Validate security token
3. Identify company & card (multi-tenant routing)
4. Lock company balance pool
5. Validate balance & limits
6. Approve/Reject
7. Deduct from company balance (if approved)
8. Release lock
9. Send response to merchant

## 🔐 Security Features

- **Webhook Authentication**: Security token validation
- **Multi-Tenant Isolation**: Complete data separation per company
- **Role-Based Access Control**: 5 distinct user roles
- **Database Locking**: Prevents race conditions
- **Audit Trail**: Complete logging of all transactions

## 📊 Key Metrics

- **Performance**: < 200ms transaction processing time
- **Availability**: 99.9% uptime SLA
- **Scalability**: Support 1000+ companies, 10,000+ concurrent transactions
- **Accuracy**: Zero balance discrepancies

## 🚀 Quick Start

### For Platform Administrators
1. Register companies on the platform
2. Monitor system health and all companies
3. Review audit logs

### For Company Administrators
1. Top up company balance
2. Issue cards to employees/members
3. Set daily and monthly spending limits
4. Assign agents to manage cards
5. View transactions and generate reports

### For Company Agents
1. Issue and manage cards (delegated by Company Admin)
2. Set spending limits
3. View transactions

### For Members/Cardholders
1. View card details
2. Check balance
3. Review personal transaction history

### For Merchants
1. Send transaction requests via webhook
2. Include security token in headers
3. Handle approval/rejection responses

## 🔧 Implementation Notes

### Database Requirements
- ACID-compliant database (PostgreSQL recommended)
- Row-level locking support (FOR UPDATE)
- Connection pooling (min: 10, max: 100)

### Concurrency Handling
- Pessimistic locking on company balance
- Lock timeout: 5 seconds
- Retry logic for lock conflicts

### Balance Management
- Company-level balance pools
- Atomic deductions
- Real-time validation
- Integrity checks after every transaction

## 📝 Logging

### Log Levels
- **CRITICAL**: Balance integrity violations, system failures
- **ERROR**: Failed operations, authentication failures
- **WARN**: Rejected transactions (balance/limits)
- **INFO**: Successful transactions, normal operations
- **DEBUG**: Detailed transaction flow

### Log Format
All logs in structured JSON format with:
- Timestamp
- Log level
- Event type
- Transaction/Company/Card IDs
- Relevant details

## 🔍 Monitoring

### Metrics to Track
- Transaction success rate (per company, global)
- Average processing time
- Database lock wait times
- Concurrent transactions per second
- Error rates by code

### Auto-Alerts
- **CRITICAL**: Balance integrity violations → Immediate
- **ERROR**: Failed auth > 10/min → Security team
- **WARN**: DB lock > 5s → DevOps team
- **INFO**: Volume > 1000/min → Scale up

## 📞 Support

For issues or questions about this system:
1. Review the error codes in `error-codes.md`
2. Check the logging section in `credit-card-system-usecase.md`
3. Consult the API endpoints documentation

## 🎯 Next Steps

1. **Development Phase**
   - Implement database schema
   - Build REST API endpoints
   - Implement webhook endpoint
   - Add authentication & authorization

2. **Testing Phase**
   - Unit tests for balance calculations
   - Integration tests for transaction flow
   - Load tests for concurrent transactions
   - Security testing for multi-tenant isolation

3. **Deployment Phase**
   - Set up database with replication
   - Configure connection pooling
   - Implement monitoring and alerts
   - Set up log aggregation

4. **Operations Phase**
   - Monitor transaction success rates
   - Track performance metrics
   - Review audit logs regularly
   - Handle balance integrity alerts

---

**Last Updated**: 2026-01-30
**Version**: 1.0
**System Type**: Multi-Tenant B2B SaaS Platform
