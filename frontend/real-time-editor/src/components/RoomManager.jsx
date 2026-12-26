import { useState } from 'react';
import './RoomManager.css';
import { API_URL } from '../config.js';
import Logo from './Logo';
import { Plus, LogIn, CircleCheck, Copy, ArrowRight, Hash, KeyRound, LogOut } from 'lucide-react';

const RoomManager = ({ onRoomReady, onLogout }) => {
    const [activeTab, setActiveTab] = useState('create'); // 'create' or 'join'
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    // Create Room State
    const [createPin, setCreatePin] = useState('');
    const [confirmPin, setConfirmPin] = useState('');
    const [generatedRoomId, setGeneratedRoomId] = useState('');

    // Join Room State
    const [joinRoomId, setJoinRoomId] = useState('');
    const [joinPin, setJoinPin] = useState('');

    const handleCreateRoom = async (e) => {
        e.preventDefault();
        setError('');

        // Validation
        if (!/^\d{6}$/.test(createPin)) {
            setError('PIN must be exactly 6 digits');
            return;
        }

        if (createPin !== confirmPin) {
            setError('PINs do not match');
            return;
        }

        setLoading(true);

        try {
            const response = await fetch(`${API_URL}/api/rooms/create`, {
                method: 'POST',
                credentials: 'include',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ pin: createPin })
            });

            const data = await response.json();

            if (response.ok) {
                setGeneratedRoomId(data.roomId);
                setCreatePin('');
                setConfirmPin('');
                // Auto-join the created room
                setTimeout(() => {
                    onRoomReady(data.roomId);
                }, 500);
            } else {
                setError(data.error || 'Failed to create room');
            }
        } catch (err) {
            setError('Network error. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const handleJoinRoom = async (e) => {
        e.preventDefault();
        setError('');

        // Validation
        if (!/^[A-Za-z0-9]{6}$/.test(joinRoomId)) {
            setError('Room ID must be exactly 6 alphanumeric characters');
            return;
        }

        if (!/^\d{6}$/.test(joinPin)) {
            setError('PIN must be exactly 6 digits');
            return;
        }

        setLoading(true);

        try {
            const response = await fetch(`${API_URL}/api/rooms/join`, {
                method: 'POST',
                credentials: 'include',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ roomId: joinRoomId, pin: joinPin })
            });

            const data = await response.json();

            if (response.ok) {
                // Successfully joined, notify parent
                onRoomReady(joinRoomId);
            } else {
                setError(data.error || 'Failed to join room');
            }
        } catch (err) {
            setError('Network error. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const copyToClipboard = () => {
        navigator.clipboard.writeText(generatedRoomId);
        alert('Room ID copied to clipboard!');
    };

    return (
        <div className="room-manager">
            <div className="room-manager-header">
                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '12px' }}>
                    <Logo size={44} wordmark />
                </div>
                <h2>Collaborative Room</h2>
                <p>Create a new room or join an existing one</p>
            </div>

            <div className="room-tabs">
                <button
                    className={`tab ${activeTab === 'create' ? 'active' : ''} `}
                    onClick={() => {
                        setActiveTab('create');
                        setError('');
                        setGeneratedRoomId('');
                    }}
                >
                    <Plus size={14} /> Create Room
                </button>
                <button
                    className={`tab ${activeTab === 'join' ? 'active' : ''} `}
                    onClick={() => {
                        setActiveTab('join');
                        setError('');
                    }}
                >
                    <LogIn size={14} /> Join Room
                </button>
            </div>

            {error && <div className="error-message">{error}</div>}

            {activeTab === 'create' && (
                <div className="tab-content">
                    {generatedRoomId ? (
                        <div className="room-created">
                            <div className="success-icon"><CircleCheck size={40} color="#059669" /></div>
                            <h3>Room Created Successfully!</h3>
                            <div className="room-id-display">
                                <label>Room ID:</label>
                                <div className="room-id-value">
                                    <code>{generatedRoomId}</code>
                                    <button onClick={copyToClipboard} className="copy-btn">
                                        <Copy size={13} /> Copy
                                    </button>
                                </div>
                            </div>
                            <p className="help-text">
                                Share this Room ID and PIN with collaborators
                            </p>
                            <button
                                className="action-btn primary"
                                onClick={() => onRoomReady(generatedRoomId)}
                            >
                                Enter Room <ArrowRight size={14} />
                            </button>
                        </div>
                    ) : (
                        <form onSubmit={handleCreateRoom}>
                            <div className="form-group">
                                <label><KeyRound size={12} /> Create 6-Digit PIN</label>
                                <input
                                    type="password"
                                    value={createPin}
                                    onChange={(e) => setCreatePin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                    placeholder="••••••"
                                    maxLength="6"
                                    required
                                    disabled={loading}
                                />
                                <small>This PIN will protect your room</small>
                            </div>

                            <div className="form-group">
                                <label><KeyRound size={12} /> Confirm PIN</label>
                                <input
                                    type="password"
                                    value={confirmPin}
                                    onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                    placeholder="••••••"
                                    maxLength="6"
                                    required
                                    disabled={loading}
                                />
                            </div>

                            <button type="submit" className="action-btn primary" disabled={loading}>
                                {loading ? 'Creating...' : 'Create Room'}
                            </button>
                        </form>
                    )}
                </div>
            )}

            {activeTab === 'join' && (
                <div className="tab-content">
                    <form onSubmit={handleJoinRoom}>
                        <div className="form-group">
                            <label><Hash size={12} /> Room ID</label>
                            <input
                                type="text"
                                value={joinRoomId}
                                onChange={(e) => setJoinRoomId(e.target.value.slice(0, 6))}
                                placeholder="e.g., aBc123"
                                maxLength="6"
                                required
                                disabled={loading}
                                style={{ fontFamily: 'monospace', fontSize: '1.1em' }}
                            />
                            <small>6-character code (case-sensitive)</small>
                        </div>

                        <div className="form-group">
                            <label><KeyRound size={12} /> 6-Digit PIN</label>
                            <input
                                type="password"
                                value={joinPin}
                                onChange={(e) => setJoinPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                placeholder="••••••"
                                maxLength="6"
                                required
                                disabled={loading}
                            />
                        </div>

                        <button type="submit" className="action-btn primary" disabled={loading}>
                            {loading ? 'Joining...' : 'Join Room'}
                        </button>
                    </form>
                </div>
            )}

            {onLogout && (
                <button onClick={onLogout} className="logout-btn">
                    <LogOut size={13} /> Logout
                </button>
            )}
        </div>
    );
};

export default RoomManager;
