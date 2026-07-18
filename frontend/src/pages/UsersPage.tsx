import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { UserPlus, Settings, Trash2, Check, X } from 'lucide-react';
import { toast } from 'react-hot-toast';

import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';

interface UserData {
  id: number;
  name: string;
  email: string;
  role: string;
  active: boolean;
  created_at: string;
}

const UsersPage: React.FC = () => {
  const [users, setUsers] = useState<UserData[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingUser, setEditingUser] = useState<UserData | null>(null);
  const [userToDelete, setUserToDelete] = useState<UserData | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'operator'
  });
  const [editData, setEditData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'operator',
    active: true
  });

  const fetchUsers = async () => {
    try {
      const resp = await api.get('/users');
      setUsers(resp.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/users', formData);
      setShowModal(false);
      fetchUsers();
      setFormData({ name: '', email: '', password: '', role: 'operator' });
      toast.success('Usuario creado correctamente');
    } catch (err) {
      toast.error('Error al crear usuario');
    }
  };

  const toggleStatus = async (user: UserData) => {
    try {
      await api.put(`/users/${user.id}`, { 
        name: user.name, 
        email: user.email,
        role: user.role, 
        active: !user.active 
      });
      fetchUsers();
      toast.success('Estado de usuario actualizado');
    } catch (err) {
      toast.error('Error al actualizar estado');
    }
  };

  const openEditModal = (user: UserData) => {
    setEditingUser(user);
    setEditData({
      name: user.name,
      email: user.email,
      password: '',
      role: user.role,
      active: !!user.active
    });
    setShowEditModal(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;

    try {
      await api.put(`/users/${editingUser.id}`, {
        name: editData.name,
        email: editData.email,
        password: editData.password,
        role: editData.role,
        active: editData.active
      });

      setShowEditModal(false);
      setEditingUser(null);
      fetchUsers();
      toast.success('Usuario actualizado correctamente');
    } catch (err) {
      toast.error('Error al actualizar usuario');
    }
  };

  const handleDeleteUser = async (user: UserData) => {
    try {
      await api.delete(`/users/${user.id}`);
      fetchUsers();
      toast.success('Usuario eliminado correctamente');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Error al eliminar usuario');
    }
  };

  return (
    <div className="fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2.5rem' }}>
        <div>
          <h1 className="font-outfit" style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>Gestión de Usuarios</h1>
          <p style={{ color: 'var(--text-secondary)' }}>Control de acceso y permisos para el personal del sistema.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <UserPlus size={18} />
          Nuevo Usuario
        </button>
      </div>

      <div className="glass-card" style={{ overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ background: 'rgba(255, 255, 255, 0.03)', borderBottom: '1px solid var(--glass-border)' }}>
              <th style={{ padding: '1.25rem' }}>Usuario</th>
              <th style={{ padding: '1.25rem' }}>Email</th>
              <th style={{ padding: '1.25rem' }}>Rol</th>
              <th style={{ padding: '1.25rem' }}>Estado</th>
              <th style={{ padding: '1.25rem' }}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array(3).fill(0).map((_, i) => (
                <tr key={i}><td colSpan={5} className="skeleton" style={{ height: '60px', margin: '10px 0' }} /></tr>
              ))
            ) : (
              users.map(user => (
                <tr key={user.id} style={{ borderBottom: '1px solid var(--glass-border)' }}>
                  <td style={{ padding: '1.25rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: 'var(--gradient-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.875rem' }}>
                        {user.name[0]}
                      </div>
                      <span style={{ fontWeight: 500 }}>{user.name}</span>
                    </div>
                  </td>
                  <td style={{ padding: '1.25rem', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>{user.email}</td>
                  <td style={{ padding: '1.25rem' }}>
                    <span style={{ 
                      padding: '4px 10px', 
                      borderRadius: '12px', 
                      fontSize: '0.75rem', 
                      fontWeight: 600,
                      background: user.role === 'admin' ? 'rgba(59, 130, 246, 0.1)' : 'rgba(255, 255, 255, 0.05)',
                      color: user.role === 'admin' ? '#3b82f6' : 'var(--text-secondary)'
                    }}>
                      {user.role.toUpperCase()}
                    </span>
                  </td>
                  <td style={{ padding: '1.25rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', color: user.active ? '#10b981' : 'var(--danger)' }}>
                      {user.active ? <Check size={14} /> : <X size={14} />}
                      {user.active ? 'Activo' : 'Inactivo'}
                    </div>
                  </td>
                  <td style={{ padding: '1.25rem' }}>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button className="btn btn-secondary" onClick={() => openEditModal(user)} style={{ padding: '0.4rem' }} title="Editar usuario">
                        <Settings size={16} />
                      </button>
                      <button className="btn btn-secondary" onClick={() => toggleStatus(user)} style={{ padding: '0.4rem' }} title={user.active ? 'Desactivar usuario' : 'Activar usuario'}>
                        {user.active ? <X size={16} /> : <Check size={16} />}
                      </button>
                      <button className="btn btn-secondary" onClick={() => setUserToDelete(user)} style={{ padding: '0.4rem', color: 'var(--danger)' }} title="Eliminar usuario">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="Crear Nuevo Usuario">
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div>
            <label className="label">Nombre Completo</label>
            <input className="input-field" required value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
          </div>
          <div>
            <label className="label">Correo Electrónico</label>
            <input className="input-field" type="email" required value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} />
          </div>
          <div>
            <label className="label">Contraseña</label>
            <input className="input-field" type="password" required value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})} />
          </div>
          <div>
            <label className="label">Rol en el Sistema</label>
            <select className="input-field" value={formData.role} onChange={e => setFormData({...formData, role: e.target.value})}>
              <option value="operator">Operador</option>
              <option value="editor">Editor</option>
              <option value="manager">Gerente</option>
              <option value="admin">Administrador (Super)</option>
            </select>
          </div>
          <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
            <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setShowModal(false)}>Cancelar</button>
            <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>Crear Usuario</button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={showEditModal} onClose={() => { setShowEditModal(false); setEditingUser(null); }} title={editingUser ? `Editar Usuario: ${editingUser.name}` : 'Editar Usuario'}>
        <form onSubmit={handleEditSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div>
            <label className="label">Nombre Completo</label>
            <input className="input-field" required value={editData.name} onChange={e => setEditData({ ...editData, name: e.target.value })} />
          </div>
          <div>
            <label className="label">Correo Electrónico</label>
            <input className="input-field" type="email" required value={editData.email} onChange={e => setEditData({ ...editData, email: e.target.value })} />
          </div>
          <div>
            <label className="label">Contraseña (opcional)</label>
            <input className="input-field" type="password" value={editData.password} onChange={e => setEditData({ ...editData, password: e.target.value })} placeholder="Dejar vacía para no cambiar" />
          </div>
          <div>
            <label className="label">Rol en el Sistema</label>
            <select className="input-field" value={editData.role} onChange={e => setEditData({ ...editData, role: e.target.value })}>
              <option value="operator">Operador</option>
              <option value="editor">Editor</option>
              <option value="manager">Gerente</option>
              <option value="admin">Administrador (Super)</option>
            </select>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <input id="edit-active" type="checkbox" checked={editData.active} onChange={e => setEditData({ ...editData, active: e.target.checked })} />
            <label htmlFor="edit-active" className="label" style={{ margin: 0 }}>Usuario activo</label>
          </div>
          <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
            <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={() => { setShowEditModal(false); setEditingUser(null); }}>Cancelar</button>
            <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>Guardar Cambios</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={userToDelete !== null}
        title="Eliminar usuario"
        message={userToDelete ? `¿Seguro que deseas eliminar al usuario ${userToDelete.name}?` : ''}
        confirmText="Eliminar"
        danger
        onClose={() => setUserToDelete(null)}
        onConfirm={async () => {
          if (!userToDelete) return;
          await handleDeleteUser(userToDelete);
          setUserToDelete(null);
        }}
      />
    </div>
  );
};

export default UsersPage;
