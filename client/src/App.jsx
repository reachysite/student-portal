// client/src/App.jsx
import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import axios from 'axios';

// Configure Axios
const API = axios.create({
  baseURL: 'http://localhost:5000/api', // ✅ FIXED (centralized /api)
});

// --- AUTH CONTEXT ---
const AuthContext = React.createContext();
const useAuth = () => React.useContext(AuthContext);

const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user')));

  const login = async (username, password) => {
    const res = await API.post('/login', { username, password });
    const userData = { token: res.data.access_token, ...parseJwt(res.data.access_token) };
    localStorage.setItem('user', JSON.stringify(userData));
    setUser(userData);
    return userData;
  };

  const register = async (username, password, role) => {
    await API.post('/register', { username, password, role });
  };

  const logout = () => {
    localStorage.removeItem('user');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

// Helper to decode JWT
function parseJwt(token) {
  const base64Url = token.split('.')[1];
  const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  const jsonPayload = decodeURIComponent(
    window.atob(base64)
      .split('')
      .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
      .join('')
  );
  return JSON.parse(jsonPayload);
}

// --- COMPONENTS ---

// 1. Login Page
const Login = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      const user = await login(username, password);
      navigate(user.role === 'teacher' ? '/teacher' : '/student');
    } catch (err) {
      alert('Login failed');
      console.error(err);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-gradient-to-r from-blue-500 to-purple-600">
      <form onSubmit={handleLogin} className="p-8 bg-white rounded-lg shadow-2xl w-96">
        <h2 className="mb-6 text-3xl font-bold text-center text-gray-800">Welcome Back</h2>
        <input
          className="w-full p-3 mb-4 border rounded"
          placeholder="Username"
          onChange={(e) => setUsername(e.target.value)}
        />
        <input
          className="w-full p-3 mb-4 border rounded"
          type="password"
          placeholder="Password"
          onChange={(e) => setPassword(e.target.value)}
        />
        <button className="w-full p-3 text-white bg-blue-600 rounded hover:bg-blue-700">
          Login
        </button>
        <p className="mt-4 text-center">
          No account? <a href="/register" className="text-blue-500">Register</a>
        </p>
      </form>
    </div>
  );
};

// 2. Register Page
const Register = () => {
  const [form, setForm] = useState({ username: '', password: '', role: 'student' });
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleRegister = async (e) => {
    e.preventDefault();
    try {
      await register(form.username, form.password, form.role);
      navigate('/');
    } catch (err) {
      alert('Registration failed');
      console.error(err);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-gradient-to-r from-green-400 to-blue-500">
      <form onSubmit={handleRegister} className="p-8 bg-white rounded-lg shadow-2xl w-96">
        <h2 className="mb-6 text-3xl font-bold text-center">Create Account</h2>
        <input
          className="w-full p-3 mb-4 border rounded"
          placeholder="Username"
          onChange={(e) => setForm({ ...form, username: e.target.value })}
        />
        <input
          className="w-full p-3 mb-4 border rounded"
          type="password"
          placeholder="Password"
          onChange={(e) => setForm({ ...form, password: e.target.value })}
        />
        <select
          className="w-full p-3 mb-4 border rounded"
          onChange={(e) => setForm({ ...form, role: e.target.value })}
        >
          <option value="student">Student</option>
          <option value="teacher">Teacher</option>
        </select>
        <button className="w-full p-3 text-white bg-green-600 rounded">
          Register
        </button>
      </form>
    </div>
  );
};

// 3. Student Dashboard
const StudentDashboard = () => {
  const [assignments, setAssignments] = useState([]);
  const { user, logout } = useAuth();

  useEffect(() => {
    API.get('/assignments').then(res => setAssignments(res.data));
  }, []);

  const handleFileUpload = async (e, assignmentId) => {
    const formData = new FormData();
    formData.append('file', e.target.files[0]);
    formData.append('assignment_id', assignmentId);
    formData.append('token', user.token);

    try {
      const res = await API.post('/submit-assignment', formData);
      alert(`Submitted! AI Score: ${res.data.ai_score.toFixed(2)}%`);
    } catch (err) {
      alert('Upload failed');
      console.error(err);
    }
  };

  if (!user || user.role === 'teacher') return <Navigate to="/" />;

  return (
    <div>
      <button onClick={logout}>Logout</button>
      {assignments.map(a => (
        <div key={a.id}>
          <h3>{a.title}</h3>
          <input type="file" onChange={(e) => handleFileUpload(e, a.id)} />
        </div>
      ))}
    </div>
  );
};

// 4. Teacher Dashboard
const TeacherDashboard = () => {
  const [assignments, setAssignments] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const { user, logout } = useAuth();

  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [key, setKey] = useState('');

  useEffect(() => {
    API.get('/assignments').then(res => setAssignments(res.data));
    API.get('/submissions').then(res => setSubmissions(res.data));
  }, []);

  const createAssignment = async (e) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append('title', title);
    formData.append('description', desc);
    formData.append('answer_key', key);
    formData.append('token', user.token);

    try {
      await API.post('/create-assignment', formData);
      alert('Created!');
      window.location.reload();
    } catch (err) {
      alert('Failed');
      console.error(err);
    }
  };

  if (!user || user.role === 'student') return <Navigate to="/" />;

  return (
    <div>
      <button onClick={logout}>Logout</button>

      <form onSubmit={createAssignment}>
        <input placeholder="Title" onChange={(e) => setTitle(e.target.value)} />
        <input placeholder="Description" onChange={(e) => setDesc(e.target.value)} />
        <input placeholder="Answer Key" onChange={(e) => setKey(e.target.value)} />
        <button>Create</button>
      </form>

      {submissions.map(s => (
        <div key={s.id}>
          {s.filename} - {s.ai_score}
        </div>
      ))}
    </div>
  );
};

// --- MAIN APP ---
function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          <Route path="/" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/student" element={<StudentDashboard />} />
          <Route path="/teacher" element={<TeacherDashboard />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;