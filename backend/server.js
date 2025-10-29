// server.js - Dubbleday Ventures API Server
// Run: node server.js

require('dotenv').config();

const fastify = require('fastify')({ logger: true });
const cors = require('@fastify/cors');
const { Pool } = require('pg');

// Database connection
const pool = new Pool({
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'dubbleday_ventures',
  password: process.env.DB_PASSWORD || 'postgres',
  port: process.env.DB_PORT || 5432,
});

// Test database connection
pool.query('SELECT NOW()', (err, res) => {
  if (err) {
    console.error('Database connection error:', err);
  } else {
    console.log('Database connected successfully');
  }
});

// CORS configuration
fastify.register(cors, {
  origin: true, // Allow all origins in development
});

// Health check
fastify.get('/health', async (request, reply) => {
  return { status: 'ok', timestamp: new Date() };
});

// ==================== BORROWERS ROUTES ====================

// Get all borrowers
fastify.get('/api/borrowers', async (request, reply) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM borrowers ORDER BY date_registered DESC'
    );
    return rows;
  } catch (error) {
    reply.code(500).send({ error: 'Failed to fetch borrowers' });
  }
});

// Get single borrower
fastify.get('/api/borrowers/:id', async (request, reply) => {
  try {
    const { id } = request.params;
    const { rows } = await pool.query(
      'SELECT * FROM borrowers WHERE id = $1',
      [id]
    );
    
    if (rows.length === 0) {
      return reply.code(404).send({ error: 'Borrower not found' });
    }
    
    return rows[0];
  } catch (error) {
    reply.code(500).send({ error: 'Failed to fetch borrower' });
  }
});

// Create borrower
fastify.post('/api/borrowers', async (request, reply) => {
  try {
    const {
      surname, first_name, middle_name, title, date_of_birth,
      state_of_origin, lga, home_address, business_address,
      phone_number, occupation, monthly_income, marital_status,
      dependants, next_of_kin_name, next_of_kin_phone,
      guarantor_name, guarantor_phone, bvn,
      bank_name, account_name, account_number, passport_url
    } = request.body;

    // Check for duplicate phone or BVN
    const duplicate = await pool.query(
      'SELECT id FROM borrowers WHERE phone_number = $1 OR bvn = $2',
      [phone_number, bvn]
    );

    if (duplicate.rows.length > 0) {
      return reply.code(400).send({ 
        error: 'Borrower with this phone number or BVN already exists' 
      });
    }

    const { rows } = await pool.query(
      `INSERT INTO borrowers (
        surname, first_name, middle_name, title, date_of_birth,
        state_of_origin, lga, home_address, business_address,
        phone_number, occupation, monthly_income, marital_status,
        dependants, next_of_kin_name, next_of_kin_phone,
        guarantor_name, guarantor_phone, bvn,
        bank_name, account_name, account_number, passport_url
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13,
        $14, $15, $16, $17, $18, $19, $20, $21, $22, $23
      ) RETURNING *`,
      [
        surname, first_name, middle_name, title, date_of_birth,
        state_of_origin, lga, home_address, business_address,
        phone_number, occupation, monthly_income, marital_status,
        dependants, next_of_kin_name, next_of_kin_phone,
        guarantor_name, guarantor_phone, bvn,
        bank_name, account_name, account_number, passport_url
      ]
    );

    reply.code(201).send(rows[0]);
  } catch (error) {
    console.error('Create borrower error:', error);
    reply.code(500).send({ error: 'Failed to create borrower' });
  }
});

// Update borrower
fastify.put('/api/borrowers/:id', async (request, reply) => {
  try {
    const { id } = request.params;
    const fields = request.body;
    
    // Build dynamic update query
    const keys = Object.keys(fields);
    const values = Object.values(fields);
    const setClause = keys.map((key, i) => `${key} = $${i + 2}`).join(', ');
    
    const { rows } = await pool.query(
      `UPDATE borrowers SET ${setClause} WHERE id = $1 RETURNING *`,
      [id, ...values]
    );
    
    if (rows.length === 0) {
      return reply.code(404).send({ error: 'Borrower not found' });
    }
    
    return rows[0];
  } catch (error) {
    reply.code(500).send({ error: 'Failed to update borrower' });
  }
});

// Search borrowers
fastify.get('/api/borrowers/search/:term', async (request, reply) => {
  try {
    const { term } = request.params;
    const { rows } = await pool.query(
      `SELECT * FROM borrowers 
       WHERE LOWER(first_name) LIKE LOWER($1) 
       OR LOWER(surname) LIKE LOWER($1)
       OR phone_number LIKE $1
       ORDER BY date_registered DESC`,
      [`%${term}%`]
    );
    return rows;
  } catch (error) {
    reply.code(500).send({ error: 'Search failed' });
  }
});

// ==================== LOANS ROUTES ====================

// Get all loans
fastify.get('/api/loans', async (request, reply) => {
  try {
    const { status } = request.query;
    let query = 'SELECT * FROM active_loans_view';
    let params = [];
    
    if (status) {
      query += ' WHERE status = $1';
      params.push(status);
    }
    
    query += ' ORDER BY disbursement_date DESC';
    
    const { rows } = await pool.query(query, params);
    return rows;
  } catch (error) {
    console.error('Get loans error:', error);
    reply.code(500).send({ error: 'Failed to fetch loans' });
  }
});

// Get single loan with details
fastify.get('/api/loans/:id', async (request, reply) => {
  try {
    const { id } = request.params;
    
    // Get loan with borrower details
    const loanQuery = await pool.query(
      `SELECT l.*, b.first_name, b.surname, b.phone_number, 
              b.occupation, b.guarantor_name, b.guarantor_phone,
              b.home_address, b.bank_name, b.account_number
       FROM loans l
       JOIN borrowers b ON l.borrower_id = b.id
       WHERE l.id = $1`,
      [id]
    );
    
    if (loanQuery.rows.length === 0) {
      return reply.code(404).send({ error: 'Loan not found' });
    }
    
    // Get payments for this loan
    const paymentsQuery = await pool.query(
      'SELECT * FROM payments WHERE loan_id = $1 ORDER BY date_paid DESC',
      [id]
    );
    
    return {
      loan: loanQuery.rows[0],
      payments: paymentsQuery.rows
    };
  } catch (error) {
    console.error('Get loan error:', error);
    reply.code(500).send({ error: 'Failed to fetch loan' });
  }
});

// Disburse new loan
fastify.post('/api/loans', async (request, reply) => {
  try {
    const {
      borrower_id, amount_approved, daily_repayment, tenure_days,
      disbursement_date, repayment_start_date, repayment_end_date,
      disbursed_by_staff, total_amount_repayable, processing_fee
    } = request.body;

    // Check if borrower has active loan
    const activeCheck = await pool.query(
      `SELECT id FROM loans 
       WHERE borrower_id = $1 AND status = 'active'`,
      [borrower_id]
    );

    if (activeCheck.rows.length > 0) {
      return reply.code(400).send({ 
        error: 'Borrower already has an active loan' 
      });
    }

    const { rows } = await pool.query(
      `INSERT INTO loans (
        borrower_id, amount_approved, daily_repayment, tenure_days,
        disbursement_date, repayment_start_date, repayment_end_date,
        disbursed_by_staff, total_amount_repayable, processing_fee
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *`,
      [
        borrower_id, amount_approved, daily_repayment, tenure_days,
        disbursement_date, repayment_start_date, repayment_end_date,
        disbursed_by_staff, total_amount_repayable, processing_fee || 0
      ]
    );

    reply.code(201).send(rows[0]);
  } catch (error) {
    console.error('Disburse loan error:', error);
    reply.code(500).send({ error: 'Failed to disburse loan' });
  }
});

// Update loan status
fastify.patch('/api/loans/:id/status', async (request, reply) => {
  try {
    const { id } = request.params;
    const { status } = request.body;

    const { rows } = await pool.query(
      'UPDATE loans SET status = $1 WHERE id = $2 RETURNING *',
      [status, id]
    );

    if (rows.length === 0) {
      return reply.code(404).send({ error: 'Loan not found' });
    }

    return rows[0];
  } catch (error) {
    reply.code(500).send({ error: 'Failed to update loan status' });
  }
});

// Get overdue loans
fastify.get('/api/loans/overdue/list', async (request, reply) => {
  try {
    const { rows } = await pool.query(
      `SELECT * FROM active_loans_view 
       WHERE is_overdue = true
       ORDER BY repayment_end_date ASC`
    );
    return rows;
  } catch (error) {
    reply.code(500).send({ error: 'Failed to fetch overdue loans' });
  }
});

// ==================== PAYMENTS ROUTES ====================

// Get payments for a loan
fastify.get('/api/payments/loan/:loan_id', async (request, reply) => {
  try {
    const { loan_id } = request.params;
    const { rows } = await pool.query(
      'SELECT * FROM payments WHERE loan_id = $1 ORDER BY date_paid DESC',
      [loan_id]
    );
    return rows;
  } catch (error) {
    reply.code(500).send({ error: 'Failed to fetch payments' });
  }
});

// Get all payments (with filters)
fastify.get('/api/payments', async (request, reply) => {
  try {
    const { date, loan_id } = request.query;
    let query = 'SELECT * FROM payments WHERE 1=1';
    let params = [];
    let paramCount = 1;

    if (date) {
      query += ` AND date_paid = $${paramCount}`;
      params.push(date);
      paramCount++;
    }

    if (loan_id) {
      query += ` AND loan_id = $${paramCount}`;
      params.push(loan_id);
      paramCount++;
    }

    query += ' ORDER BY date_paid DESC';

    const { rows } = await pool.query(query, params);
    return rows;
  } catch (error) {
    reply.code(500).send({ error: 'Failed to fetch payments' });
  }
});

// Record payment
fastify.post('/api/payments', async (request, reply) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');

    const {
      loan_id, amount_paid, date_paid, paid_by_name,
      payment_method, remark
    } = request.body;

    // Get loan details and calculate balance
    const loanQuery = await client.query(
      'SELECT total_amount_repayable FROM loans WHERE id = $1',
      [loan_id]
    );

    if (loanQuery.rows.length === 0) {
      await client.query('ROLLBACK');
      return reply.code(404).send({ error: 'Loan not found' });
    }

    const totalRepayable = parseFloat(loanQuery.rows[0].total_amount_repayable);

    // Get total paid so far
    const paidQuery = await client.query(
      'SELECT COALESCE(SUM(amount_paid), 0) as total_paid FROM payments WHERE loan_id = $1',
      [loan_id]
    );

    const totalPaid = parseFloat(paidQuery.rows[0].total_paid);
    const newBalance = totalRepayable - totalPaid - parseFloat(amount_paid);

    if (newBalance < 0) {
      await client.query('ROLLBACK');
      return reply.code(400).send({ 
        error: 'Payment amount exceeds remaining balance' 
      });
    }

    // Insert payment
    const paymentResult = await client.query(
      `INSERT INTO payments (
        loan_id, amount_paid, date_paid, paid_by_name,
        payment_method, remark, balance_remaining
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *`,
      [
        loan_id, amount_paid, date_paid, paid_by_name,
        payment_method, remark, Math.max(0, newBalance)
      ]
    );

    // Update loan status if fully paid
    if (newBalance <= 0) {
      await client.query(
        "UPDATE loans SET status = 'completed' WHERE id = $1",
        [loan_id]
      );
    }

    await client.query('COMMIT');
    reply.code(201).send(paymentResult.rows[0]);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Record payment error:', error);
    reply.code(500).send({ error: 'Failed to record payment' });
  } finally {
    client.release();
  }
});

// Get today's collections
fastify.get('/api/payments/today', async (request, reply) => {
  try {
    const { rows } = await pool.query(
      `SELECT p.*, l.borrower_id, b.first_name, b.surname
       FROM payments p
       JOIN loans l ON p.loan_id = l.id
       JOIN borrowers b ON l.borrower_id = b.id
       WHERE p.date_paid = CURRENT_DATE
       ORDER BY p.created_at DESC`
    );
    return rows;
  } catch (error) {
    reply.code(500).send({ error: 'Failed to fetch today\'s payments' });
  }
});

// ==================== REPORTS ROUTES ====================

// Dashboard statistics
fastify.get('/api/reports/dashboard', async (request, reply) => {
  try {
    const statsQuery = await pool.query('SELECT * FROM dashboard_stats');
    
    const todayQuery = await pool.query(
      `SELECT COALESCE(SUM(amount_paid), 0) as today_total 
       FROM payments 
       WHERE date_paid = CURRENT_DATE`
    );

    const overdueQuery = await pool.query(
      `SELECT COUNT(*) as overdue_count 
       FROM active_loans_view 
       WHERE is_overdue = true`
    );

    return {
      ...statsQuery.rows[0],
      today_collections: parseFloat(todayQuery.rows[0].today_total),
      overdue_loans: parseInt(overdueQuery.rows[0].overdue_count)
    };
  } catch (error) {
    console.error('Dashboard stats error:', error);
    reply.code(500).send({ error: 'Failed to fetch dashboard stats' });
  }
});

// Monthly report
fastify.get('/api/reports/monthly', async (request, reply) => {
  try {
    const { month, year } = request.query;
    const currentDate = month && year 
      ? `${year}-${month.padStart(2, '0')}-01`
      : 'CURRENT_DATE';

    const { rows } = await pool.query(
      `SELECT 
        b.id as borrower_id,
        b.first_name || ' ' || b.surname as customer_name,
        b.phone_number,
        b.date_registered,
        l.amount_approved as loan_amount,
        COALESCE(SUM(p.amount_paid), 0) as amount_repaid,
        l.total_amount_repayable - COALESCE(SUM(p.amount_paid), 0) as outstanding_balance,
        l.status as loan_status
       FROM borrowers b
       LEFT JOIN loans l ON b.id = l.borrower_id
       LEFT JOIN payments p ON l.id = p.loan_id
       WHERE DATE_TRUNC('month', b.date_registered) = DATE_TRUNC('month', ${currentDate}::date)
          OR DATE_TRUNC('month', l.disbursement_date) = DATE_TRUNC('month', ${currentDate}::date)
       GROUP BY b.id, b.first_name, b.surname, b.phone_number, 
                b.date_registered, l.amount_approved, l.total_amount_repayable, l.status
       ORDER BY b.date_registered DESC`
    );

    return rows;
  } catch (error) {
    console.error('Monthly report error:', error);
    reply.code(500).send({ error: 'Failed to generate monthly report' });
  }
});

// ==================== START SERVER ====================

const start = async () => {
  try {
    await fastify.listen({ 
      port: process.env.PORT || 3001,
      host: '0.0.0.0'
    });
    console.log(`Server running on http://localhost:${process.env.PORT || 3001}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();