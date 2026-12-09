import React, { useState } from 'react';
import Button from 'react-bootstrap/Button';
import { createAccount, login } from './auth';

export function Login({ onLogin }) {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [isCreatingAccount, setIsCreatingAccount] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState('');

    async function handleSubmit(event) {
        event.preventDefault();
        setIsSubmitting(true);
        setError('');

        try {
            const user = isCreatingAccount
                ? await createAccount(email, password)
                : await login(email, password);
            setPassword('');
            onLogin(user);
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setIsSubmitting(false);
        }
    }

    return (
        <section className="home-login-card">
            <div className="home-login-header">
                <h2>{isCreatingAccount ? 'Create Account' : 'Log In'}</h2>
                <p>Sign in to save your game history.</p>
            </div>
            <form className="login-form" onSubmit={handleSubmit}>
                <div className="login-form-field">
                    <label htmlFor="email">Email</label>
                    <input
                        type="email"
                        id="email"
                        name="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        placeholder="Enter email"
                    />
                </div>

                <div className="login-form-field">
                    <label htmlFor="password">Password</label>
                    <input
                        type="password"
                        id="password"
                        name="password"
                        autoComplete={isCreatingAccount ? 'new-password' : 'current-password'}
                        required
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        placeholder="Enter password"
                    />
                </div>

                {error && <p className="login-error" role="alert">{error}</p>}

                <div className="login-actions">
                    <Button
                        className="login-submit-button"
                        type="submit"
                        disabled={isSubmitting}
                    >
                        {isSubmitting
                            ? 'Please wait...'
                            : isCreatingAccount
                                ? 'Create Account'
                                : 'Log In'}
                    </Button>
                    <Button
                        className="login-mode-toggle"
                        type="button"
                        variant="link"
                        onClick={() => {
                            setIsCreatingAccount((creating) => !creating);
                            setError('');
                        }}
                        disabled={isSubmitting}
                    >
                        {isCreatingAccount ? 'Already have an account? Log in' : 'Create an account'}
                    </Button>
                </div>
            </form>
        </section>
    );
}
