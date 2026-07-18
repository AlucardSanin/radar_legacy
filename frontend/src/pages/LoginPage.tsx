import React, { useState } from 'react';
import { useAuth } from '../store/AuthContext';
import { useNavigate } from 'react-router-dom';
import { Mail, Lock, Eye, EyeOff, Loader2, ShieldCheck, ArrowRight } from 'lucide-react';

const LoginPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    
    try {
      await login({ email, password });
      navigate('/dashboard');
    } catch (err: any) {
      const message = err.response?.data?.message || 'Credenciales inválidas';
      setError(message);
      setLoading(false);
    }
  };

  return (
    <div className="login-page-container">
      {/* Background Elements */}
      <div className="mesh-gradient" />
      <div className="glow-orb orb-1" />
      <div className="glow-orb orb-2" />

      <div className="glass-card login-card fade-in">
        <div className="login-header">
          <div className="radar-icon-container">
            <ShieldCheck size={40} className="radar-pulse" />
            <div className="radar-sweep" />
          </div>
          <h1 className="font-outfit login-title">RADAR</h1>
          <p className="login-subtitle">Gestión Logística Avanzada</p>
        </div>

        <form onSubmit={handleSubmit} className="login-form">
          <div className="input-group">
            <label>Correo Electrónico</label>
            <div className="input-wrapper">
              <Mail className="input-icon" size={20} />
              <input 
                className="modern-input"
                type="email" 
                placeholder="usuario@radar.com" 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </div>
          
          <div className="input-group">
            <label>Contraseña</label>
            <div className="input-wrapper">
              <Lock className="input-icon" size={20} />
              <input 
                className="modern-input"
                type={showPassword ? "text" : "password"} 
                placeholder="••••••••" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button 
                type="button" 
                className="pw-toggle"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
          </div>

          {error && (
            <div className="error-alert fade-in">
              {error}
            </div>
          )}

          <button 
            className="btn-primary modern-submit" 
            type="submit" 
            disabled={loading}
          >
            {loading ? (
              <Loader2 className="spin" size={20} />
            ) : (
              <>
                Entrar al Sistema
                <ArrowRight size={20} />
              </>
            )}
          </button>
        </form>
        
        <footer className="login-footer">
          <p>© 2026 Radar Logistics. Todos los derechos reservados.</p>
        </footer>
      </div>

      <style>{`
        .login-page-container {
          height: 100vh;
          width: 100vw;
          display: flex;
          align-items: center;
          justify-content: center;
          background-color: #070117;
          overflow: hidden;
          position: relative;
        }

        .mesh-gradient {
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          background: radial-gradient(circle at 18% 18%, rgba(197, 122, 255, 0.4), transparent 18%),
                      radial-gradient(circle at 82% 18%, rgba(111, 76, 255, 0.22), transparent 18%),
                      radial-gradient(circle at 50% 84%, rgba(255, 255, 255, 0.1), transparent 16%);
          z-index: 1;
        }

        .glow-orb {
          position: absolute;
          width: 560px;
          height: 560px;
          border-radius: 50%;
          filter: blur(120px);
          z-index: 0;
          opacity: 0.22;
          animation: float 24s infinite alternate ease-in-out;
        }

        .orb-1 {
          background: radial-gradient(circle, rgba(197, 122, 255, 0.5) 0%, rgba(124, 92, 255, 0.16) 55%, transparent 80%);
          top: -220px;
          right: -140px;
        }

        .orb-2 {
          background: radial-gradient(circle, rgba(149, 97, 255, 0.36) 0%, rgba(255, 255, 255, 0.12) 45%, transparent 70%);
          bottom: -220px;
          left: -120px;
          animation-delay: -12s;
        }

        @keyframes float {
          from { transform: translate(0, 0); }
          to { transform: translate(80px, 80px); }
        }

        .error-alert {
          background: rgba(255, 82, 113, 0.12);
          color: #ffc9d6;
          border: 1px solid rgba(255, 82, 113, 0.26);
          padding: 0.95rem 1rem;
          border-radius: 18px;
          font-size: 0.94rem;
          line-height: 1.4;
          text-align: center;
          margin-top: -0.4rem;
          margin-bottom: 0.5rem;
        }

        .login-card {
          width: 100%;
          max-width: 500px;
          padding: 3rem 2.25rem;
          z-index: 10;
          margin: 1.5rem;
          background: linear-gradient(180deg, rgba(47, 13, 107, 0.96), rgba(25, 8, 75, 0.98));
          border: 1px solid rgba(231, 168, 255, 0.28);
          box-shadow: 0 30px 90px rgba(15, 7, 50, 0.65);
          border-radius: 32px;
        }

        .login-header {
          text-align: center;
          margin-bottom: 2.25rem;
        }

        .radar-icon-container {
          width: 76px;
          height: 76px;
          margin: 0 auto 1.5rem;
          background: linear-gradient(180deg, rgba(123, 97, 255, 0.22), rgba(89, 52, 255, 0.08));
          border-radius: 22px;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #d6c5ff;
          position: relative;
          overflow: hidden;
          box-shadow: inset 2px 2px 10px rgba(255,255,255,0.08), 0 12px 20px rgba(71, 33, 157, 0.25);
        }

        .radar-pulse {
          animation: pulse 2.4s infinite ease-in-out;
        }

        .radar-sweep {
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          background: linear-gradient(90deg, transparent 0%, rgba(184, 140, 255, 0.24) 50%, transparent 100%);
          animation: sweep 3.6s infinite linear;
        }

        .login-title {
          font-size: 2.95rem;
          letter-spacing: 0.12em;
          margin-bottom: 0.45rem;
          background: linear-gradient(180deg, #ffffff 0%, #d5b4ff 60%, #9f6bff 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
        }

        .login-subtitle {
          color: rgba(235, 220, 255, 0.9);
          font-size: 0.95rem;
        }

        .login-form {
          display: flex;
          flex-direction: column;
          gap: 1.5rem;
        }

        .input-group label {
          display: block;
          font-size: 0.8rem;
          font-weight: 700;
          color: rgba(215, 205, 255, 0.72);
          text-transform: uppercase;
          letter-spacing: 0.1em;
          margin-bottom: 0.6rem;
        }

        .input-wrapper {
          position: relative;
          display: flex;
          align-items: center;
        }

        .input-icon {
          position: absolute;
          left: 1rem;
          color: rgba(190, 175, 255, 0.75);
          transition: color 0.3s;
        }

        .modern-input {
          width: 100%;
          padding: 1rem 1rem 1rem 3rem;
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(197, 122, 255, 0.36);
          border-radius: 18px;
          color: #f7f4ff;
          font-size: 1rem;
          transition: all 0.3s ease;
          box-shadow: inset 3px 3px 18px rgba(0,0,0,0.25);
        }

        .modern-input::placeholder {
          color: rgba(255, 255, 255, 0.45);
        }

        .modern-input:focus {
          outline: none;
          background: rgba(255, 255, 255, 0.06);
          border-color: rgba(184, 140, 255, 0.65);
          box-shadow: 0 0 0 5px rgba(184, 140, 255, 0.16);
        }

        .modern-input:focus + .input-icon {
          color: #b8a1ff;
        }

        .pw-toggle {
          position: absolute;
          right: 1rem;
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid rgba(255,255,255,0.08);
          color: rgba(235, 227, 255, 0.86);
          cursor: pointer;
          padding: 0.55rem;
          border-radius: 50%;
          transition: all 0.2s ease;
        }

        .pw-toggle:hover {
          color: #fff;
          background: rgba(184, 140, 255, 0.16);
          transform: translateY(-1px);
        }

        .login-options {
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 0.85rem;
          gap: 1rem;
          flex-wrap: wrap;
        }

        .checkbox-container {
          display: flex;
          align-items: center;
          gap: 0.65rem;
          color: rgba(215, 205, 255, 0.75);
          cursor: pointer;
        }

        .checkbox-container input {
          accent-color: #b78cff;
        }

        .forgot-pw {
          color: #f0dcff;
          text-decoration: none;
          font-weight: 600;
          transition: all 0.2s ease;
        }

        .forgot-pw:hover {
          text-decoration: underline;
          color: #ffffff;
        }

        .modern-submit {
          width: 100%;
          padding: 1.1rem;
          font-size: 1rem;
          margin-top: 1rem;
          border-radius: 999px;
          border: none;
          background: linear-gradient(135deg, #d98dff 0%, #7a40ff 100%);
          color: #fff;
          box-shadow: 0 18px 38px rgba(129, 60, 255, 0.32);
        }

        .modern-submit:hover {
          transform: translateY(-1px);
          filter: saturate(1.08);
        }

        .error-alert {
          padding: 0.75rem 1rem;
          background: rgba(255, 92, 136, 0.1);
          border: 1px solid rgba(255, 92, 136, 0.2);
          border-radius: 14px;
          color: #ffc6d8;
          font-size: 0.85rem;
          text-align: center;
        }

        .login-footer {
          margin-top: 3rem;
          text-align: center;
          font-size: 0.75rem;
          color: rgba(215, 205, 255, 0.6);
        }
      `}</style>
    </div>
  );
};

export default LoginPage;
