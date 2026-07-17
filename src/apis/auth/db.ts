import fs from 'fs';

const dbPath = 'src/apis/auth/user.json';

export interface User {
    id: string;
    username: string;
    email?: string;
    avatarUrl?: string;
}

if (!fs.existsSync(dbPath)) {
    fs.writeFileSync(dbPath, JSON.stringify([]));
}

export const db = {
    getUsers: (): User[] => {
        const data = fs.readFileSync(dbPath, 'utf-8');
        return JSON.parse(data);
    },
    saveUsers: (users: User[]) => {
        fs.writeFileSync(dbPath, JSON.stringify(users, null, 2));
    },
    findOrCreateUser: (userData: any): User => {
        const users = db.getUsers();
        
        let user = users.find(u => u.id === userData.id);

        if (!user) {
            user = { 
                id: userData.id, 
                username: userData.username,
                avatarUrl: userData.avatarUrl
            };
            users.push(user);
            db.saveUsers(users);
        }
        
        return user;
    }
};