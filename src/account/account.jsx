import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    changePassword,
    deleteAccount,
    getRecentGames,
    updateGamePieceStyle
} from '../auth';

const defaultGamePieceStyle = 'japanese-kanji';

export function Account({ user, onUserChange, authLoading }) {
    const [gamePieceStyle, setGamePieceStyle] = useState(
        user?.gamePieceStyle ?? defaultGamePieceStyle
    );
    const [isSavingGamePieceStyle, setIsSavingGamePieceStyle] = useState(false);
    const [gamePieceStyleError, setGamePieceStyleError] = useState('');
    const [quote, setQuote] = useState(null);
    const [quoteError, setQuoteError] = useState('');
    const [recentGames, setRecentGames] = useState([]);
    const [gamesLoading, setGamesLoading] = useState(true);
    const [gamesError, setGamesError] = useState('');
    const [deleteError, setDeleteError] = useState('');
    const [isDeleting, setIsDeleting] = useState(false);
    const [isPasswordFormOpen, setIsPasswordFormOpen] = useState(false);
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [passwordError, setPasswordError] = useState('');
    const [passwordSuccess, setPasswordSuccess] = useState('');
    const [isChangingPassword, setIsChangingPassword] = useState(false);

    useEffect(() => {
        let isMounted = true;

        if (authLoading) {
            return () => {
                isMounted = false;
            };
        }

        if (!user) {
            setRecentGames([]);
            setGamesLoading(false);
            return () => {
                isMounted = false;
            };
        }

        setGamesLoading(true);
        setGamesError('');
        getRecentGames()
            .then((games) => {
                if (!Array.isArray(games)) {
                    throw new Error('Game history returned invalid data');
                }
                if (isMounted) {
                    setRecentGames(games);
                }
            })
            .catch((error) => {
                if (isMounted) {
                    setGamesError(error.message);
                }
            })
            .finally(() => {
                if (isMounted) {
                    setGamesLoading(false);
                }
            });

        return () => {
            isMounted = false;
        };
    }, [user?.email, authLoading]);

    useEffect(() => {
        setGamePieceStyle(user?.gamePieceStyle ?? defaultGamePieceStyle);
    }, [user?.gamePieceStyle]);

    useEffect(() => {
        setIsPasswordFormOpen(false);
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setPasswordError('');
        setPasswordSuccess('');
    }, [user?.email]);

    useEffect(() => {
        const controller = new AbortController();

        async function loadQuote() {
            try {
                const response = await fetch('/api/quote', { signal: controller.signal });
                if (!response.ok) {
                    throw new Error(`Quote request failed (${response.status})`);
                }

                const result = await response.json();
                if (typeof result.quote !== 'string' || typeof result.character !== 'string') {
                    throw new Error('Quote service returned invalid data');
                }

                setQuote(result);
            } catch (error) {
                if (error.name !== 'AbortError') {
                    console.error('Unable to load an anime quote:', error);
                    setQuoteError('Unable to load a quote right now. Please try again later.');
                }
            }
        }

        loadQuote();
        return () => controller.abort();
    }, []);

    async function handleGamePieceStyleChange(event) {
        setGamePieceStyleError('');
        setIsSavingGamePieceStyle(true);

        try {
            const result = await updateGamePieceStyle(event.target.value);
            setGamePieceStyle(result.gamePieceStyle);
            onUserChange({ ...user, gamePieceStyle: result.gamePieceStyle });
        } catch (error) {
            setGamePieceStyleError(error.message);
        } finally {
            setIsSavingGamePieceStyle(false);
        }
    }

    async function handleDeleteAccount() {
        if (!window.confirm('Are you sure you want to delete your account?')) {
            return;
        }

        if (!window.confirm('This permanently deletes your account. This cannot be undone. Continue?')) {
            return;
        }

        setDeleteError('');
        setIsDeleting(true);
        try {
            await deleteAccount();
            onUserChange(null);
        } catch (error) {
            setDeleteError(error.message);
        } finally {
            setIsDeleting(false);
        }
    }

    function handlePasswordFormToggle() {
        setIsPasswordFormOpen((isOpen) => !isOpen);
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setPasswordError('');
        setPasswordSuccess('');
    }

    async function handlePasswordChange(event) {
        event.preventDefault();
        setPasswordError('');
        setPasswordSuccess('');

        if (newPassword !== confirmPassword) {
            setPasswordError('New passwords do not match.');
            return;
        }

        setIsChangingPassword(true);
        try {
            await changePassword(currentPassword, newPassword);
            setCurrentPassword('');
            setNewPassword('');
            setConfirmPassword('');
            setPasswordSuccess('Your password has been updated.');
        } catch (error) {
            setPasswordError(error.message);
        } finally {
            setIsChangingPassword(false);
        }
    }

    return (
        <main className="container py-5">
            <section id="account-info">
                <h2>
                    Account Information
                </h2>
                <h3>
                    {authLoading
                        ? 'Loading account...'
                        : `Email: ${user?.email ?? 'Not signed in'}`}
                </h3>
                {!authLoading && user && (
                    <button
                        type="button"
                        className="account-password-toggle"
                        aria-expanded={isPasswordFormOpen}
                        aria-controls="password-change-form"
                        onClick={handlePasswordFormToggle}
                    >
                        {isPasswordFormOpen ? 'Cancel password change' : 'Change password'}
                    </button>
                )}
                {!authLoading && user && (
                    <div className="mt-3">
                        <button
                            className="btn btn-danger"
                            onClick={handleDeleteAccount}
                            disabled={isDeleting}
                        >
                            {isDeleting ? 'Deleting account...' : 'Delete Account'}
                        </button>
                        {deleteError && <p className="mt-2" role="alert">{deleteError}</p>}
                    </div>
                )}
            </section>

            {!authLoading && user && (
                <section
                    id="password-change-form"
                    className="home-login-card account-password-card"
                    hidden={!isPasswordFormOpen}
                >
                    <div className="home-login-header">
                        <h2>Change Password</h2>
                        <p>Verify your current password before choosing a new one.</p>
                    </div>
                    <form className="login-form" onSubmit={handlePasswordChange}>
                        <div className="login-form-field">
                            <label htmlFor="current-password">Current password</label>
                            <input
                                type="password"
                                id="current-password"
                                name="current-password"
                                autoComplete="current-password"
                                required
                                value={currentPassword}
                                onChange={(event) => setCurrentPassword(event.target.value)}
                            />
                        </div>
                        <div className="login-form-field">
                            <label htmlFor="new-password">New password</label>
                            <input
                                type="password"
                                id="new-password"
                                name="new-password"
                                autoComplete="new-password"
                                required
                                value={newPassword}
                                onChange={(event) => setNewPassword(event.target.value)}
                            />
                        </div>
                        <div className="login-form-field">
                            <label htmlFor="confirm-password">Confirm new password</label>
                            <input
                                type="password"
                                id="confirm-password"
                                name="confirm-password"
                                autoComplete="new-password"
                                required
                                value={confirmPassword}
                                onChange={(event) => setConfirmPassword(event.target.value)}
                            />
                        </div>
                        {passwordError && (
                            <p className="login-error" role="alert">{passwordError}</p>
                        )}
                        {passwordSuccess && (
                            <p className="password-success" role="status">{passwordSuccess}</p>
                        )}
                        <button
                            className="login-submit-button"
                            type="submit"
                            disabled={isChangingPassword}
                        >
                            {isChangingPassword ? 'Updating password...' : 'Update password'}
                        </button>
                    </form>
                </section>
            )}

            <section id="customize-cosmetic">
                <h3>Customize Game</h3>
                <label htmlFor="game-piece-style">Select game pieces:</label>

                <select
                    id="game-piece-style"
                    name="selected-game-pieces"
                    value={gamePieceStyle}
                    onChange={handleGamePieceStyleChange}
                    disabled={authLoading || !user || isSavingGamePieceStyle}
                >
                    <option value="japanese-kanji">Japanese Kanji</option>
                    <option value="cartoony">Cartoony</option>
                    <option value="english-names">English Names</option>
                </select>
                {!authLoading && !user && <p>Log in to save your preference.</p>}
                {isSavingGamePieceStyle && <p aria-live="polite">Saving preference...</p>}
                {gamePieceStyleError && <p role="alert">{gamePieceStyleError}</p>}
            </section>


            <section id="match-history">
                <h3>Recent Games</h3>
                {authLoading || gamesLoading ? (
                    <p aria-live="polite">Loading games...</p>
                ) : !user ? (
                    <p>Log in to view your game history.</p>
                ) : gamesError ? (
                    <p role="alert">Unable to load games: {gamesError}</p>
                ) : recentGames.length === 0 ? (
                    <p>
                        No games yet. <Link to="/play">Play some shogi!</Link>
                    </p>
                ) : (
                    <ol>
                        {recentGames.map((game, index) => {
                            const playedAt = new Date(game.playedAt);
                            const validDate = !Number.isNaN(playedAt.getTime());

                            return (
                                <li key={game._id ?? `${game.playedAt}-${index}`}>
                                    <article className="match">
                                        <p>Opponent: {game.opponent}</p>
                                        <p>
                                            Result: {game.winner === user.email ? 'You won' : 'You lost'}
                                        </p>
                                        <p>
                                            Played:{' '}
                                            {validDate
                                                ? playedAt.toLocaleString()
                                                : 'Date unavailable'}
                                        </p>
                                    </article>
                                </li>
                            );
                        })}
                    </ol>
                )}
            </section>

            <section id="anime-api">
                <h3>Random Anime Quote</h3>

                <div id="quote-container">
                    {quoteError ? (
                        <p role="alert">{quoteError}</p>
                    ) : quote ? (
                        <p id="quote">
                            "{quote.quote}" — {quote.character}
                            {quote.anime && ` (${quote.anime})`}
                        </p>
                    ) : (
                        <p aria-live="polite">Loading quote...</p>
                    )}
                </div>

            </section>


        </main>

    );
}