import bcrypt from 'bcryptjs';
import { UserRecord, UserRepository } from './auth.repository';

const SALT_ROUNDS = 10;

/** Registration and login rules. Knows nothing about HTTP or SQL. */
export class AuthService {
  constructor(private readonly users: UserRepository) {}

  /** Creates a user with a bcrypt-hashed password and returns the public user. */
  async register(email: string, password: string): Promise<UserRecord> {
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    return this.users.create({ email, passwordHash });
  }
}
