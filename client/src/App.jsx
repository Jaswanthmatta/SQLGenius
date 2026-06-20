import React, { useState, useEffect } from 'react';
import { 
  Sparkles, 
  History, 
  Trash2, 
  Copy, 
  Check, 
  Database, 
  Terminal, 
  FileText, 
  ArrowRight, 
  Play, 
  Code, 
  HelpCircle,
  Undo2,
  RefreshCw,
  Eye
} from 'lucide-react';

// Preset Schema DDLs
const PRESET_SCHEMAS = {
  none: '',
  ecommerce: `CREATE TABLE users (
  id INT PRIMARY KEY,
  name VARCHAR(100),
  email VARCHAR(100) UNIQUE,
  created_at TIMESTAMP
);

CREATE TABLE products (
  id INT PRIMARY KEY,
  name VARCHAR(100),
  price DECIMAL(10, 2),
  category VARCHAR(50),
  stock_quantity INT
);

CREATE TABLE orders (
  id INT PRIMARY KEY,
  user_id INT REFERENCES users(id),
  order_date TIMESTAMP,
  status VARCHAR(20),
  total_amount DECIMAL(10, 2)
);

CREATE TABLE order_items (
  id INT PRIMARY KEY,
  order_id INT REFERENCES orders(id),
  product_id INT REFERENCES products(id),
  quantity INT,
  unit_price DECIMAL(10, 2)
);`,
  crm: `CREATE TABLE accounts (
  id INT PRIMARY KEY,
  company_name VARCHAR(100),
  industry VARCHAR(50),
  revenue DECIMAL(15, 2),
  employees INT,
  created_at TIMESTAMP
);

CREATE TABLE contacts (
  id INT PRIMARY KEY,
  account_id INT REFERENCES accounts(id),
  first_name VARCHAR(50),
  last_name VARCHAR(50),
  email VARCHAR(100)
);

CREATE TABLE deals (
  id INT PRIMARY KEY,
  account_id INT REFERENCES accounts(id),
  title VARCHAR(100),
  value DECIMAL(12, 2),
  stage VARCHAR(30), -- 'Prospecting', 'Proposal', 'Closed Won', 'Closed Lost'
  close_date DATE
);`,
  school: `CREATE TABLE students (
  id INT PRIMARY KEY,
  first_name VARCHAR(50),
  last_name VARCHAR(50),
  email VARCHAR(100),
  enrollment_date DATE
);

CREATE TABLE courses (
  id INT PRIMARY KEY,
  course_code VARCHAR(10),
  title VARCHAR(100),
  credits INT
);

CREATE TABLE enrollments (
  id INT PRIMARY KEY,
  student_id INT REFERENCES students(id),
  course_id INT REFERENCES courses(id),
  semester VARCHAR(20),
  grade VARCHAR(2) -- 'A', 'B', 'C', 'D', 'F'
);`
};

const SUGGESTED_PROMPTS = {
  none: [
    "Find all users who registered in the last 7 days.",
    "Show the average product price grouped by category.",
    "List top 5 earners in the company."
  ],
  ecommerce: [
    "Find the top 5 products by total sales revenue.",
    "List users who have spent more than 500 dollars in total.",
    "Count the number of pending orders."
  ],
  crm: [
    "Calculate the average deal value for companies in the 'Technology' industry.",
    "List all contact emails for accounts with more than 500 employees.",
    "Show deals in 'Closed Won' stage sorted by value descending."
  ],
  school: [
    "Find students who got an 'A' grade in course code 'CS101' last semester.",
    "Count enrollments for each course and show only courses with more than 10 students.",
    "Show students who enrolled in 2025 but haven't completed any course."
  ]
};

// Custom Regex SQL Syntax Highlighter
const SQLHighlighter = ({ code }) => {
  if (!code) return null;
  
  const keywords = [
    'SELECT', 'FROM', 'WHERE', 'AND', 'OR', 'JOIN', 'ON', 'LEFT', 'RIGHT', 'INNER',
    'OUTER', 'GROUP BY', 'ORDER BY', 'LIMIT', 'OFFSET', 'AS', 'INSERT', 'UPDATE', 'DELETE',
    'CREATE', 'TABLE', 'ALTER', 'DROP', 'INDEX', 'FOREIGN KEY', 'PRIMARY KEY', 'REFERENCES',
    'NOT NULL', 'DEFAULT', 'COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'HAVING', 'IN', 'LIKE', 'BETWEEN',
    'IS NULL', 'IS NOT NULL', 'WITH', 'UNION', 'ALL', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'RETURNING'
  ];
  
  const keywordRegex = new RegExp(`\\b(${keywords.join('|')})\\b`, 'gi');
  
  let highlighted = code
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/(['"`])(.*?)\1/g, '<span class="text-emerald-400">$&</span>')
    .replace(/\b(\d+)\b/g, '<span class="text-amber-400">$&</span>')
    .replace(keywordRegex, '<span class="text-brand-pink font-semibold">$&</span>')
    .replace(/(--.*)/g, '<span class="text-slate-500 italic">$&</span>')
    .replace(/(\/\*[\s\S]*?\*\/)/g, '<span class="text-slate-500 italic">$&</span>');

  return (
    <pre className="font-mono text-sm leading-relaxed overflow-x-auto whitespace-pre-wrap scrollbar">
      <code dangerouslySetInnerHTML={{ __html: highlighted }} />
    </pre>
  );
};

export default function App() {
  const [showApp, setShowApp] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [dialect, setDialect] = useState('PostgreSQL');
  const [schemaPreset, setSchemaPreset] = useState('none');
  const [schemaContext, setSchemaContext] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  
  // AI Response state
  const [result, setResult] = useState(null);
  
  // History state
  const [history, setHistory] = useState([]);
  const [copied, setCopied] = useState(false);

  const API_BASE = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    ? 'http://localhost:5000/api'
    : '/api';

  // Load history on mount
  useEffect(() => {
    fetchHistory();
  }, []);

  // Update schema text when preset changes
  useEffect(() => {
    setSchemaContext(PRESET_SCHEMAS[schemaPreset]);
  }, [schemaPreset]);

  const fetchHistory = async () => {
    try {
      const res = await fetch(`${API_BASE}/history`);
      if (res.ok) {
        const data = await res.json();
        setHistory(data);
      }
    } catch (err) {
      console.error('Error fetching history:', err);
    }
  };

  const handleGenerate = async (e) => {
    if (e) e.preventDefault();
    if (!prompt.trim()) return;

    setIsLoading(true);
    setResult(null);

    try {
      const res = await fetch(`${API_BASE}/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          dialect,
          schemaContext
        })
      });

      if (!res.ok) {
        throw new Error('Server returned an error');
      }

      const data = await res.json();
      setResult(data);

      // Save to history on success
      await saveToHistory(prompt, data.sql, data.explanation, schemaContext, dialect);
    } catch (err) {
      console.error('Error generating SQL:', err);
      alert('Failed to generate SQL. Make sure the backend server is running on port 5000.');
    } finally {
      setIsLoading(false);
    }
  };

  const saveToHistory = async (promptText, sqlText, explanationText, schemaText, dialectName) => {
    try {
      const res = await fetch(`${API_BASE}/history`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: promptText,
          generated_sql: sqlText,
          explanation: explanationText,
          schema_used: schemaText,
          dialect: dialectName
        })
      });

      if (res.ok) {
        fetchHistory(); // Refresh history list
      }
    } catch (err) {
      console.error('Error saving history:', err);
    }
  };

  const handleDeleteHistory = async (id, e) => {
    e.stopPropagation(); // Prevent loading item
    try {
      const res = await fetch(`${API_BASE}/history/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setHistory(history.filter(item => item.id !== id));
      }
    } catch (err) {
      console.error('Error deleting history:', err);
    }
  };

  const handleLoadHistoryItem = (item) => {
    setPrompt(item.prompt);
    setDialect(item.dialect);
    setSchemaContext(item.schema_used || '');
    // Deduce if it matches any preset
    let matchedPreset = 'none';
    for (const [key, ddl] of Object.entries(PRESET_SCHEMAS)) {
      if (ddl && item.schema_used === ddl) {
        matchedPreset = key;
        break;
      }
    }
    setSchemaPreset(matchedPreset);
    setResult({
      sql: item.generated_sql,
      explanation: item.explanation,
      schemaAssumed: item.schema_used ? 'Used specified schema context.' : 'No schema context provided.',
      mockData: [] // Mock data is not saved in database to keep schema clean
    });
  };

  const handleCopyCode = () => {
    if (!result?.sql) return;
    navigator.clipboard.writeText(result.sql);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePresetSelect = (presetKey) => {
    setSchemaPreset(presetKey);
  };

  const handleSuggestionClick = (suggestion) => {
    setPrompt(suggestion);
  };

  return (
    <div className="min-h-screen text-slate-100 flex flex-col font-sans selection:bg-brand-purple selection:text-white">
      
      {/* 1. Landing Page Section */}
      {!showApp ? (
        <div className="flex-1 flex flex-col justify-between relative overflow-hidden">
          {/* Background Decorative Blur Blobs */}
          <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-brand-purple/20 rounded-full filter blur-[120px] animate-pulse-slow"></div>
          <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-brand-blue/20 rounded-full filter blur-[120px] animate-pulse-slow" style={{ animationDelay: '3s' }}></div>
          
          {/* Header */}
          <header className="max-w-7xl mx-auto w-full px-6 py-6 flex justify-between items-center z-10">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-brand-purple to-brand-pink flex items-center justify-center shadow-lg shadow-brand-purple/30">
                <Terminal className="w-5 h-5 text-white" />
              </div>
              <span className="font-extrabold text-xl tracking-tight bg-gradient-to-r from-white via-slate-100 to-slate-400 bg-clip-text text-transparent">
                SQL<span className="text-brand-purple">Genius</span>
              </span>
            </div>
            
            <button 
              onClick={() => setShowApp(true)}
              className="px-5 py-2.5 rounded-xl bg-white/5 border border-white/10 hover:border-brand-purple/50 hover:bg-brand-purple/10 text-slate-200 transition-all duration-300 font-medium text-sm flex items-center gap-2 hover:shadow-[0_0_15px_rgba(139,92,246,0.2)]"
            >
              Launch Sandbox
              <ArrowRight className="w-4 h-4" />
            </button>
          </header>

          {/* Hero Section */}
          <main className="flex-1 max-w-5xl mx-auto px-6 flex flex-col items-center justify-center text-center z-10 py-12">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-purple/10 border border-brand-purple/30 text-brand-purple text-xs font-semibold uppercase tracking-wider mb-8 animate-bounce">
              <Sparkles className="w-3.5 h-3.5" /> Powered by Gemini AI
            </div>

            <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight leading-[1.1] mb-6">
              Convert Natural Language <br />
              into <span className="bg-gradient-to-r from-brand-purple via-brand-pink to-brand-blue bg-clip-text text-transparent glow-text-purple">Production-Ready SQL</span>
            </h1>

            <p className="text-lg md:text-xl text-slate-400 max-w-2xl mx-auto mb-10 font-normal leading-relaxed">
              Describe what you want in plain English. Out comes clean, syntactically-correct SQL code, complete with explanations, schema validation, and mock output visualization.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center mb-16 w-full max-w-md">
              <button 
                onClick={() => setShowApp(true)}
                className="w-full sm:w-auto px-8 py-4 rounded-xl bg-gradient-to-r from-brand-purple to-brand-pink text-white font-semibold flex items-center justify-center gap-3 transition-all duration-300 hover:shadow-[0_0_30px_rgba(139,92,246,0.4)] hover:scale-[1.02]"
              >
                Get Started Free
                <Play className="w-4 h-4 fill-current" />
              </button>
              
              <a
                href="#features"
                className="w-full sm:w-auto px-8 py-4 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-slate-300 font-semibold transition-all duration-300 flex items-center justify-center"
              >
                Learn More
              </a>
            </div>

            {/* UI Mockup Preview */}
            <div className="w-full max-w-4xl relative group">
              <div className="absolute inset-0 bg-gradient-to-r from-brand-purple to-brand-pink opacity-20 blur-2xl rounded-2xl group-hover:opacity-30 transition-all duration-500"></div>
              <div className="glass-panel rounded-2xl overflow-hidden border border-white/10 shadow-2xl relative">
                {/* Window header */}
                <div className="h-10 border-b border-white/5 bg-slate-900/80 px-4 flex items-center justify-between">
                  <div className="flex gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-red-500/80"></span>
                    <span className="w-3 h-3 rounded-full bg-yellow-500/80"></span>
                    <span className="w-3 h-3 rounded-full bg-green-500/80"></span>
                  </div>
                  <div className="text-xs text-slate-500 font-mono">sqlgenius.io/sandbox</div>
                  <div className="w-12"></div>
                </div>
                {/* Mock contents */}
                <div className="p-6 md:p-8 grid md:grid-cols-2 gap-6 text-left">
                  <div className="flex flex-col gap-4">
                    <div className="text-xs text-brand-purple font-semibold uppercase tracking-wider">English Description</div>
                    <div className="bg-slate-950/80 border border-white/5 p-4 rounded-xl font-mono text-sm text-slate-300 h-28 flex flex-col justify-between">
                      <span>"Show me the top 5 customers who spent the most in our store, along with their emails and total amount spent."</span>
                      <span className="text-xs text-slate-600">Dialect: PostgreSQL</span>
                    </div>
                    <div className="h-12 bg-gradient-to-r from-brand-purple to-brand-pink rounded-xl flex items-center justify-center font-semibold text-sm gap-2 opacity-90 shadow-md">
                      <Sparkles className="w-4 h-4" /> Generate SQL Query
                    </div>
                  </div>
                  <div className="flex flex-col gap-4">
                    <div className="text-xs text-brand-pink font-semibold uppercase tracking-wider">Generated Output</div>
                    <div className="bg-slate-950 border border-white/5 p-4 rounded-xl font-mono text-xs text-slate-300 h-44 overflow-hidden relative">
                      <div className="text-brand-pink">SELECT</div>
                      <div className="pl-4">c.name, c.email, <span className="text-brand-pink">SUM</span>(o.total_amount) <span className="text-brand-pink">AS</span> total_spent</div>
                      <div className="text-brand-pink">FROM</div>
                      <div className="pl-4">customers c</div>
                      <div className="text-brand-pink">JOIN</div>
                      <div className="pl-4">orders o <span className="text-brand-pink">ON</span> c.id = o.customer_id</div>
                      <div className="text-brand-pink">GROUP BY</div>
                      <div className="pl-4">c.id, c.name, c.email</div>
                      <div className="text-brand-pink">ORDER BY</div>
                      <div className="pl-4">total_spent DESC</div>
                      <div className="text-brand-pink">LIMIT <span className="text-amber-400">5</span>;</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </main>

          {/* Features Section */}
          <section id="features" className="max-w-7xl mx-auto w-full px-6 py-24 border-t border-white/5 z-10">
            <h2 className="text-3xl font-bold text-center mb-16 bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent">
              Features engineered for modern developers
            </h2>
            <div className="grid md:grid-cols-3 gap-8">
              <div className="glass-panel-interactive p-6 rounded-2xl flex flex-col gap-4">
                <div className="w-12 h-12 rounded-xl bg-brand-purple/10 border border-brand-purple/20 flex items-center justify-center text-brand-purple">
                  <Terminal className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-bold">SQL Generators & Dialects</h3>
                <p className="text-slate-400 text-sm leading-relaxed">
                  Support for PostgreSQL, MySQL, SQLite, Oracle, and SQL Server. Get query formatting tailored exactly to your target syntax.
                </p>
              </div>
              <div className="glass-panel-interactive p-6 rounded-2xl flex flex-col gap-4">
                <div className="w-12 h-12 rounded-xl bg-brand-pink/10 border border-brand-pink/20 flex items-center justify-center text-brand-pink">
                  <Database className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-bold">Custom Database Schemas</h3>
                <p className="text-slate-400 text-sm leading-relaxed">
                  Provide your own tables and DDL statements. The AI matches column names and relations perfectly to generate queries that actually work.
                </p>
              </div>
              <div className="glass-panel-interactive p-6 rounded-2xl flex flex-col gap-4">
                <div className="w-12 h-12 rounded-xl bg-brand-teal/10 border border-brand-teal/20 flex items-center justify-center text-brand-teal">
                  <Eye className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-bold">Mock Data Emulator</h3>
                <p className="text-slate-400 text-sm leading-relaxed">
                  Instantly visualize your query's output with simulated results tables. See immediately if the logic matches your goals.
                </p>
              </div>
            </div>
          </section>

          {/* Footer */}
          <footer className="border-t border-white/5 py-8 text-center text-xs text-slate-500 z-10">
            &copy; {new Date().getFullYear()} SQLGenius. Built with React, Node.js, and Google Gemini AI.
          </footer>
        </div>
      ) : (
        
        /* 2. SQL Generator Sandbox Dashboard */
        <div className="flex-1 flex flex-col h-screen overflow-hidden">
          {/* Dashboard Header */}
          <header className="border-b border-white/5 bg-dark-900 px-6 py-4 flex items-center justify-between z-10 shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-brand-purple to-brand-pink flex items-center justify-center shadow-md">
                <Terminal className="w-4 h-4 text-white" />
              </div>
              <span className="font-extrabold text-lg tracking-tight">
                SQL<span className="text-brand-purple">Genius</span> <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-white/5 text-slate-400 border border-white/5 ml-2 uppercase tracking-wide">Sandbox</span>
              </span>
            </div>
            
            <button 
              onClick={() => setShowApp(false)}
              className="text-xs text-slate-400 hover:text-slate-100 flex items-center gap-1.5 transition-colors px-3 py-1.5 rounded-lg hover:bg-white/5 border border-transparent hover:border-white/5"
            >
              <Undo2 className="w-3.5 h-3.5" /> Back to Landing Page
            </button>
          </header>

          {/* Main Dashboard Layout */}
          <div className="flex-1 flex overflow-hidden">
            
            {/* LEFT SIDEBAR: History & Settings (Width: 20%) */}
            <aside className="w-80 border-r border-white/5 bg-slate-950/40 flex flex-col justify-between shrink-0 overflow-y-auto scrollbar">
              {/* Dialect Selector */}
              <div className="p-4 border-b border-white/5">
                <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5 text-brand-purple" /> SQL Dialect
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {['PostgreSQL', 'MySQL', 'SQLite', 'MS SQL Server'].map((dbDialect) => (
                    <button
                      key={dbDialect}
                      onClick={() => setDialect(dbDialect)}
                      className={`px-3 py-2 rounded-lg text-xs font-semibold text-center transition-all ${
                        dialect === dbDialect
                          ? 'bg-brand-purple/20 border border-brand-purple/50 text-white shadow-lg shadow-brand-purple/5'
                          : 'bg-white/5 border border-white/5 hover:border-white/10 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {dbDialect}
                    </button>
                  ))}
                </div>
              </div>

              {/* History list */}
              <div className="flex-1 flex flex-col overflow-hidden min-h-0">
                <div className="p-4 border-b border-white/5 flex items-center justify-between shrink-0">
                  <div className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5 text-brand-pink" /> History ({history.length})
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-2 scrollbar">
                  {history.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center p-4 text-slate-500 text-xs">
                      <History className="w-8 h-8 mb-2 opacity-20" />
                      No generation history yet.
                    </div>
                  ) : (
                    history.map((item) => (
                      <div
                        key={item.id}
                        onClick={() => handleLoadHistoryItem(item)}
                        className="group p-3 rounded-lg bg-white/5 border border-white/5 hover:border-brand-purple/30 hover:bg-brand-purple/5 cursor-pointer transition-all duration-200 flex flex-col gap-1.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white/5 text-slate-400 group-hover:bg-brand-purple/10 group-hover:text-brand-purple uppercase">
                            {item.dialect}
                          </span>
                          <button
                            onClick={(e) => handleDeleteHistory(item.id, e)}
                            className="text-slate-500 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity p-0.5"
                            title="Delete query"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <p className="text-xs text-slate-300 font-medium line-clamp-2 leading-relaxed">
                          "{item.prompt}"
                        </p>
                        <span className="text-[10px] text-slate-500">
                          {new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </aside>

            {/* CENTER PANEL: Query Input & Schema Setup (Width: 40%) */}
            <main className="flex-1 flex flex-col border-r border-white/5 bg-slate-950/20 overflow-y-auto scrollbar">
              <form onSubmit={handleGenerate} className="p-6 flex flex-col gap-6">
                
                {/* Plain English Input */}
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-brand-pink" /> 1. Describe your query
                  </label>
                  <div className="relative">
                    <textarea
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                      placeholder="e.g. Find all students above 18 who registered in 2025 and list them by age descending..."
                      className="w-full h-32 px-4 py-3 text-sm glass-input text-slate-200 resize-none font-sans leading-relaxed focus:ring-1 focus:ring-brand-purple"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleGenerate();
                        }
                      }}
                    />
                    <div className="absolute bottom-2.5 right-3 text-[10px] text-slate-500 font-mono pointer-events-none">
                      Press Enter to Generate
                    </div>
                  </div>
                </div>

                {/* Schema Selection */}
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Database className="w-3.5 h-3.5 text-brand-purple" /> 2. Database Schema Context (Optional)
                    </label>
                    <span className="text-[10px] text-slate-500 font-medium">Presets speed up generation</span>
                  </div>
                  
                  {/* Preset Selector Buttons */}
                  <div className="flex gap-1.5">
                    {[
                      { key: 'none', label: 'Blank Schema' },
                      { key: 'ecommerce', label: 'E-commerce' },
                      { key: 'crm', label: 'SaaS CRM' },
                      { key: 'school', label: 'School DB' }
                    ].map((preset) => (
                      <button
                        type="button"
                        key={preset.key}
                        onClick={() => handlePresetSelect(preset.key)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                          schemaPreset === preset.key
                            ? 'bg-brand-purple/10 border-brand-purple/40 text-brand-purple shadow-sm'
                            : 'bg-white/5 border-white/5 text-slate-400 hover:border-white/10 hover:text-slate-300'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  {/* DDL Schema Context Area */}
                  <div className="relative">
                    <textarea
                      value={schemaContext}
                      onChange={(e) => {
                        setSchemaContext(e.target.value);
                        setSchemaPreset('none'); // Set preset to none if edited manually
                      }}
                      placeholder="Paste your CREATE TABLE DDLs here to generate queries that match your exact tables..."
                      className="w-full h-40 px-4 py-3 text-xs glass-input font-mono text-slate-400 focus:text-slate-300 resize-y leading-relaxed focus:ring-1 focus:ring-brand-purple scrollbar"
                    />
                  </div>
                </div>

                {/* Submit Action Button */}
                <button
                  type="submit"
                  disabled={isLoading || !prompt.trim()}
                  className="w-full py-3.5 rounded-xl bg-gradient-to-r from-brand-purple to-brand-pink hover:opacity-90 disabled:opacity-50 text-white font-bold text-sm tracking-wide shadow-lg shadow-brand-purple/20 hover:shadow-brand-purple/35 flex items-center justify-center gap-2 hover:scale-[1.005] active:scale-[0.995] transition-all disabled:pointer-events-none"
                >
                  {isLoading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Generating Queries...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      Generate {dialect} Query
                    </>
                  )}
                </button>

                {/* Suggestions Section */}
                <div className="border-t border-white/5 pt-4">
                  <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2.5 flex items-center gap-1">
                    <HelpCircle className="w-3.5 h-3.5" /> Try these prompt suggestions:
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {SUGGESTED_PROMPTS[schemaPreset].map((suggestion, idx) => (
                      <button
                        type="button"
                        key={idx}
                        onClick={() => handleSuggestionClick(suggestion)}
                        className="text-left text-xs px-3 py-2 rounded-lg bg-slate-900/40 hover:bg-slate-900 border border-white/5 hover:border-white/10 text-slate-400 hover:text-slate-200 transition-colors leading-relaxed"
                      >
                        "{suggestion}"
                      </button>
                    ))}
                  </div>
                </div>

              </form>
            </main>

            {/* RIGHT PANEL: Generated Output & Visualizations (Width: 40%) */}
            <section className="flex-1 bg-dark-900/40 overflow-y-auto flex flex-col justify-start scrollbar">
              
              {/* Output Content */}
              {isLoading ? (
                <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
                  <div className="relative mb-6">
                    <div className="w-16 h-16 rounded-2xl bg-brand-purple/10 border border-brand-purple/30 flex items-center justify-center text-brand-purple animate-pulse">
                      <Sparkles className="w-8 h-8 animate-spin" style={{ animationDuration: '3s' }} />
                    </div>
                    <div className="absolute inset-0 bg-brand-purple/20 blur-xl rounded-full animate-ping opacity-30"></div>
                  </div>
                  <h3 className="text-lg font-bold mb-2">Analyzing Prompt & Schema</h3>
                  <p className="text-slate-400 text-sm max-w-xs leading-relaxed">
                    Consulting our AI SQL model to produce optimized {dialect} instructions...
                  </p>
                </div>
              ) : result ? (
                <div className="p-6 flex flex-col gap-6">
                  
                  {/* SQL Output Box */}
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                        <Code className="w-3.5 h-3.5 text-brand-pink" /> SQL Query
                      </div>
                      <button
                        onClick={handleCopyCode}
                        className="text-xs text-slate-400 hover:text-slate-200 flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 border border-white/5 hover:border-white/10 transition-colors"
                      >
                        {copied ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                            <span className="text-emerald-400">Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy SQL</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="w-full rounded-xl bg-slate-950 p-5 border border-white/5 shadow-inner min-h-[100px]">
                      <SQLHighlighter code={result.sql} />
                    </div>
                  </div>

                  {/* Schema Assumptions */}
                  {result.schemaAssumed && result.schemaAssumed !== 'N/A' && (
                    <div className="p-4 rounded-xl bg-brand-blue/5 border border-brand-blue/15 text-xs flex flex-col gap-2">
                      <div className="font-bold text-brand-blue uppercase tracking-wider flex items-center gap-1">
                        <Database className="w-3.5 h-3.5" /> Schema Context Mapping
                      </div>
                      <p className="text-slate-300 leading-relaxed">{result.schemaAssumed}</p>
                    </div>
                  )}

                  {/* Explanation Section */}
                  <div className="flex flex-col gap-2">
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-brand-teal" /> Plain English Explanation
                    </div>
                    <div className="p-5 rounded-xl bg-white/5 border border-white/5 text-sm text-slate-300 leading-relaxed">
                      {result.explanation.split('\n').map((line, idx) => (
                        <p key={idx} className={line.trim().startsWith('-') || line.trim().startsWith('*') || /^\d+\./.test(line.trim()) ? 'pl-4 mt-2' : 'mt-2'}>
                          {line}
                        </p>
                      ))}
                    </div>
                  </div>

                  {/* Mock Results Visualization */}
                  {result.mockData && result.mockData.length > 0 && (
                    <div className="flex flex-col gap-2">
                      <div className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                        <Eye className="w-3.5 h-3.5 text-brand-purple" /> Simulated Output Preview
                      </div>
                      <div className="w-full rounded-xl border border-white/5 overflow-hidden bg-slate-950/40">
                        <div className="overflow-x-auto scrollbar">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="bg-slate-900 border-b border-white/5 text-slate-400">
                                {Object.keys(result.mockData[0]).map((key) => (
                                  <th key={key} className="px-4 py-3 font-semibold font-mono">{key}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {result.mockData.map((row, rowIdx) => (
                                <tr key={rowIdx} className="border-b border-white/5 hover:bg-white/[0.02]">
                                  {Object.values(row).map((val, valIdx) => (
                                    <td key={valIdx} className="px-4 py-2.5 font-mono text-slate-300">
                                      {typeof val === 'object' && val !== null ? JSON.stringify(val) : String(val)}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  )}

                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-500">
                  <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/5 flex items-center justify-center text-slate-400 mb-4 opacity-50">
                    <Terminal className="w-8 h-8" />
                  </div>
                  <h3 className="font-bold text-slate-400 mb-1">Waiting for generator input</h3>
                  <p className="text-xs max-w-xs leading-relaxed">
                    Type a plain English request on the left pane and click "Generate SQL" to see results.
                  </p>
                </div>
              )}

            </section>

          </div>
        </div>
      )}

    </div>
  );
}
