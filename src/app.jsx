import React, { useEffect, useState } from 'react';
import 'bootstrap/dist/css/bootstrap.min.css';
import './app.css';
import { BrowserRouter, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { Home } from './home/home';
import { Account } from './account/account';
import { Play } from './play/play';
import { Rules } from './rules/rules';
import { History } from './history/history';
import { ScrollToTop } from './scrollToTop';
import { getCurrentUser } from './auth';

export default function App() {
    const [isNavigationExpanded, setIsNavigationExpanded] = useState(false);
    const [user, setUser] = useState(null);
    const [authLoading, setAuthLoading] = useState(true);
    const [authError, setAuthError] = useState('');

    useEffect(() => {
        let isMounted = true;

        getCurrentUser()
            .then((currentUser) => {
                if (isMounted) {
                    setUser(currentUser);
                }
            })
            .catch((error) => {
                console.error('Unable to check the current login:', error);
                if (isMounted) {
                    setAuthError('Unable to check your sign-in status. Please refresh the page.');
                }
            })
            .finally(() => {
                if (isMounted) {
                    setAuthLoading(false);
                }
            });

        return () => {
            isMounted = false;
        };
    }, []);

    return (
        <BrowserRouter>

            <div>
                <ScrollToTop />
                <header className="navbar navbar-expand-lg">
                    <div className="container-fluid">

                        <NavLink className="navbar-brand" to="/">
                            <h1 id="navbar-brand-text">Shogi Showdown</h1>
                        </NavLink>

                        <button
                            className="navbar-toggler"
                            type="button"
                            aria-controls="mainNavigation"
                            aria-expanded={isNavigationExpanded}
                            aria-label="Toggle navigation"
                            onClick={() => setIsNavigationExpanded((expanded) => !expanded)}>

                            <span className="navbar-toggler-icon"></span>
                        </button>

                        <nav
                            className={`collapse navbar-collapse${isNavigationExpanded ? ' show' : ''}`}
                            id="mainNavigation">
                            <ul className="navbar-nav">

                                <li className="nav-item">
                                    <NavLink className="btn btn-outline-light" to="/">Home</NavLink>
                                </li>

                                <li className="nav-item">
                                    <NavLink className="btn btn-outline-light" to="/account">Account</NavLink>
                                </li>

                                <li className="nav-item">
                                    <NavLink className="btn btn-outline-light" to="/play">Play</NavLink>
                                </li>

                                <li className="nav-item">
                                    <NavLink className="btn btn-outline-light" to="/rules">Rules</NavLink>
                                </li>

                                <li className="nav-item" id="nav-item-last">
                                    <NavLink className="btn btn-outline-light" to="/history">History</NavLink>
                                </li>

                            </ul>
                        </nav>

                    </div>
                </header>

                <PersistentPlay user={user} />

                <Routes>
                    <Route
                        path='/'
                        element={
                            <Home
                                user={user}
                                onUserChange={setUser}
                                authLoading={authLoading}
                                authError={authError}
                            />
                        }
                        exact
                    />
                    <Route
                        path='/account'
                        element={
                            <Account
                                user={user}
                                onUserChange={setUser}
                                authLoading={authLoading}
                            />
                        }
                    />
                    <Route path='/play' element={null} />
                    <Route path='/rules' element={<Rules user={user} />} />
                    <Route path='/history' element={<History />} />
                    <Route path='*' element={<NotFound />} />
                </Routes>

                <footer>
                    <p>
                        Shogi Showdown - 2026 - Made by Jarrett Sorensen
                    </p>
                    <p>
                        <a href="https://github.com/JaysterNumber1/startup">
                            GitHub Repository
                        </a>
                    </p>
                </footer>
            </div>
        </BrowserRouter>

    );
}

function PersistentPlay({ user }) {
    const location = useLocation();
    const isActive = location.pathname === '/play';
    const [hasVisitedPlay, setHasVisitedPlay] = useState(isActive);

    useEffect(() => {
        if (isActive) {
            setHasVisitedPlay(true);
        }
    }, [isActive]);

    if (!hasVisitedPlay) {
        return null;
    }

    return <Play user={user} isActive={isActive} />;
}

function NotFound() {
    return (
        <main class="container py-5">

            <section>
                <div className='error-div'>
                    <p className='not-found'>
                        404 - Site not found.
                    </p>
                    <img
                        src="images/Sharaku-404.jpg"
                        alt='Famous Japanese painting "Sharaku"'
                        className='not-found-image'
                    />

                    <img
                        src="images/Sharaku-404.jpg"
                        alt='Famous Japanese painting "Sharaku"'
                        className='not-found-image'
                        style={{ transform: 'scaleX(-1)' }}
                    />

                </div>

            </section>
        </main>
    );
}
