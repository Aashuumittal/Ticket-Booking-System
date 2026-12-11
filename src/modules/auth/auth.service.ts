import bcrypt from 'bcryptjs';
import { UnauthorizedError } from '../../shared/errors';
import { UserRecord, UserRepository } from './auth.repository';
import { TokenService } from './token.service';

const SALT_ROUNDS = 10;

/** Registration and login rules. Knows nothing about HTTP or SQL. */
export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly tokens: TokenService
  ) {}

  /** Creates a user with a bcrypt-hashed password and returns the public user. */
  async register(email: string, password: string): Promise<UserRecord> {
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    return this.users.create({ email, passwordHash });
  }

  /**
   * Checks credentials and returns a signed token.
   * Unknown emails and wrong passwords get the same error, so the response
   * does not reveal which accounts exist.
   */
  async login(email: string, password: string): Promise<string> {
    const user = await this.users.findByEmail(email);
    const passwordMatches = user ? await bcrypt.compare(password, user.passwordHash) : false;

    if (!user || !passwordMatches) {
      throw new UnauthorizedError('Invalid email or password');
    }
    return this.tokens.sign(user);
  }
}
