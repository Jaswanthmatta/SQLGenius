import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { db } from './db.js';

// Load environment variables
dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Initialize Database
db.initialize();

// Initialize Gemini API
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
let genAI = null;
if (GEMINI_API_KEY) {
  genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
} else {
  console.warn('WARNING: GEMINI_API_KEY is not set in environment variables. SQL generation will return placeholder queries.');
}

// Routes
// 1. Generate SQL from Natural Language Prompt
app.post('/api/generate', async (req, res) => {
  const { prompt, dialect = 'PostgreSQL', schemaContext = '' } = req.body;

  if (!prompt) {
    return res.status(400).json({ error: 'Prompt is required' });
  }

  // Fallback if no Gemini API Key is provided
  if (!genAI) {
    return res.json({
      sql: `SELECT * FROM users WHERE age > 18; -- Please set GEMINI_API_KEY in server/.env to get real AI generations`,
      explanation: 'This is a fallback placeholder query because the server does not have a GEMINI_API_KEY configured.',
      mockData: [
        { id: 1, name: 'Alice Smith', age: 24, email: 'alice@example.com' },
        { id: 2, name: 'Bob Jones', age: 19, email: 'bob@example.com' },
        { id: 3, name: 'Charlie Brown', age: 31, email: 'charlie@example.com' }
      ],
      schemaAssumed: 'Assumed a simple "users" table with columns: id (INTEGER), name (VARCHAR), age (INTEGER), email (VARCHAR).'
    });
  }

  try {
    const model = genAI.getGenerativeModel({
      model: 'gemini-1.5-flash',
      generationConfig: { responseMimeType: 'application/json' }
    });

    const systemPrompt = `You are an expert SQL Generator. Your task is to convert plain English descriptions into correct SQL queries.
You must output a JSON object containing EXACTLY these keys:
1. "sql": The generated SQL query as a clean string. Do NOT enclose the SQL in markdown code blocks like \`\`\`sql. Just return the raw SQL code.
2. "explanation": A clear, step-by-step explanation of what the query does.
3. "mockData": An array of objects representing mock rows (5-10 rows) that might be returned by this query. The objects should have keys matching the column names selected in the SQL query.
4. "schemaAssumed": A brief description of the tables/columns assumed for this query if they weren't explicitly provided, or how they match the user's custom schema.

Dialect to target: ${dialect} (e.g. PostgreSQL, MySQL, SQLite, MS SQL Server, Oracle).
Custom database schema context provided by user (if any):
${schemaContext}

Always prioritize the custom schema context if provided. If the prompt does not align with the custom schema or no custom schema is provided, design a logical schema that makes sense for the prompt and document it in "schemaAssumed".`;

    const userPrompt = `Generate SQL for: "${prompt}"`;

    const response = await model.generateContent([
      { text: systemPrompt },
      { text: userPrompt }
    ]);

    const rawText = response.response.text();
    const result = JSON.parse(rawText);

    res.json({
      sql: result.sql,
      explanation: result.explanation,
      mockData: result.mockData || [],
      schemaAssumed: result.schemaAssumed || 'N/A'
    });
  } catch (error) {
    console.error('Gemini API Error:', error);
    res.status(500).json({ error: 'Failed to generate SQL. Please try again.', details: error.message });
  }
});

// 2. Fetch Generation History
app.get('/api/history', async (req, res) => {
  try {
    const result = await db.query(
      'SELECT id, prompt, generated_sql, explanation, schema_used, dialect, created_at FROM query_history ORDER BY created_at DESC LIMIT 30'
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Failed to fetch history:', error);
    res.status(500).json({ error: 'Failed to retrieve query history' });
  }
});

// 3. Save to History
app.post('/api/history', async (req, res) => {
  const { prompt, generated_sql, explanation, schema_used = '', dialect = 'PostgreSQL' } = req.body;

  if (!prompt || !generated_sql) {
    return res.status(400).json({ error: 'Prompt and generated SQL are required' });
  }

  try {
    const result = await db.query(
      'INSERT INTO query_history (prompt, generated_sql, explanation, schema_used, dialect) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [prompt, generated_sql, explanation, schema_used, dialect]
    );

    // SQLite doesn't support RETURNING clause in simple syntax, handle fallback response
    let insertedRow = null;
    if (result.rows && result.rows.length > 0) {
      insertedRow = result.rows[0];
    } else {
      // SQLite return fallback (retrieve last inserted ID)
      const lastIdResult = await db.query('SELECT last_insert_rowid() as id');
      const lastId = lastIdResult.rows[0]?.id;
      insertedRow = { id: lastId, prompt, generated_sql, explanation, schema_used, dialect, created_at: new Date() };
    }

    res.status(201).json(insertedRow);
  } catch (error) {
    console.error('Failed to save history:', error);
    res.status(500).json({ error: 'Failed to save query history' });
  }
});

// 4. Delete History Item
app.delete('/api/history/:id', async (req, res) => {
  const { id } = req.params;
  try {
    await db.query('DELETE FROM query_history WHERE id = $1', [id]);
    res.json({ message: 'History item deleted successfully' });
  } catch (error) {
    console.error('Failed to delete history item:', error);
    res.status(500).json({ error: 'Failed to delete history item' });
  }
});

// Serve frontend in production
const frontendDistPath = path.resolve(__dirname, '../client/dist');
app.use(express.static(frontendDistPath));

app.get('*', (req, res) => {
  // If we have index.html, serve it, otherwise just return API status
  res.sendFile(path.join(frontendDistPath, 'index.html'), (err) => {
    if (err) {
      res.json({ message: 'AI SQL Generator API is running. Build the frontend to view the dashboard.' });
    }
  });
});

// Start Server
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
  });
}

export default app;
