/**
 * Authentication middleware
 * Ensures the user is authenticated before accessing protected routes
 */
export const isAuthenticated = (req, res, next) => {
    if (req.isAuthenticated()) {
        return next();
    }
    res.status(401).json({ error: 'Authentication required. Please log in.' });
};

/**
 * Optional authentication middleware
 * Allows the request to proceed even if not authenticated
 * Useful for routes that have different behavior for authenticated vs unauthenticated users
 */
export const optionalAuth = (req, res, next) => {
    // Always proceed, but req.user will be undefined if not authenticated
    next();
};
