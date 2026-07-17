import jwt from 'jsonwebtoken';
import { Request, Response } from 'express';

const ACCESS_SECRET = process.env.ACCESS_SECRET || 'super_secret_access';
const REFRESH_SECRET = process.env.REFRESH_SECRET || 'super_secret_refresh';


export const handleOAuthCallback = (req: Request, res: Response) => {
    const user = (req as any).user as any;

    const accessToken = jwt.sign({ userId: user.id }, ACCESS_SECRET, { expiresIn: '15m' });
    const refreshToken = jwt.sign({ userId: user.id }, REFRESH_SECRET, { expiresIn: '7d' });

    res.cookie('refreshToken', refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
    });

    res.redirect(`http://localhost:3000/login-success?token=${accessToken}`);
};

export const refreshToken = (req: Request, res: Response) => {
    const refreshTokenValue = req.cookies?.refreshToken as string | undefined;
    if (!refreshTokenValue) return res.status(401).json({ message: 'No refresh token' });
    try {
        const decoded = jwt.verify(refreshTokenValue, REFRESH_SECRET) as unknown as { userId: string };
        const newAccessToken = jwt.sign({ userId: decoded.userId }, ACCESS_SECRET, { expiresIn: '15m' });
        return res.json({ accessToken: newAccessToken });
    } catch (err) {
        return res.status(403).json({ message: 'Invalid refresh token' });
    }
};