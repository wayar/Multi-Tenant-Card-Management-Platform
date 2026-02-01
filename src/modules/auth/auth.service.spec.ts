import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuthService } from './auth.service';
import { PrismaService } from '@/database/prisma.service';
import { Role } from '@common/enums/role.enum';
import { createMockPrismaService, MockPrismaService } from '@/test-utils/prisma-mock.helper';
import * as bcrypt from 'bcrypt';

// Mock bcrypt
jest.mock('bcrypt');

describe('AuthService', () => {
  let service: AuthService;
  let prismaService: MockPrismaService;
  let jwtService: jest.Mocked<JwtService>;

  const mockUser = {
    id: 'user-123',
    email: 'test@example.com',
    passwordHash: '$2b$10$hashedpassword',
    fullName: 'Test User',
    phoneNumber: '+1234567890',
    role: Role.MEMBER,
    companyId: 'company-123',
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    const mockPrismaService = createMockPrismaService();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: JwtService,
          useValue: {
            sign: jest.fn(),
            verify: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    prismaService = mockPrismaService;
    jwtService = module.get(JwtService) as jest.Mocked<JwtService>;

    // Set environment variables
    process.env.JWT_SECRET = 'test-secret';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
    process.env.JWT_EXPIRES_IN = '3600';
    process.env.JWT_REFRESH_EXPIRES_IN = '604800';
  });

  describe('register', () => {
    const registerDto = {
      email: 'newuser@example.com',
      password: 'Password123!',
      fullName: 'New User',
      phoneNumber: '+1234567890',
      role: Role.MEMBER,
      companyId: 'company-123',
    };

    it('should successfully register a new user', async () => {
      prismaService.user.findUnique.mockResolvedValue(null);
      (bcrypt.hash as jest.Mock).mockResolvedValue('$2b$10$hashedpassword');
      prismaService.user.create.mockResolvedValue({
        ...mockUser,
        email: registerDto.email,
        fullName: registerDto.fullName,
      } as any);

      const result = await service.register(registerDto);

      expect(result.success).toBe(true);
      expect(result.message).toBe('User registered successfully');
      expect(result.user.email).toBe(registerDto.email);
      expect(prismaService.user.findUnique).toHaveBeenCalledWith({
        where: { email: registerDto.email },
      });
      expect(bcrypt.hash).toHaveBeenCalledWith(registerDto.password, 10);
      expect(prismaService.user.create).toHaveBeenCalled();
    });

    it('should throw error if user already exists', async () => {
      prismaService.user.findUnique.mockResolvedValue(mockUser as any);

      await expect(service.register(registerDto)).rejects.toThrow(BadRequestException);
      await expect(service.register(registerDto)).rejects.toThrow(
        'User with this email already exists'
      );
    });

    it('should throw error if non-platform admin has no company ID', async () => {
      const invalidDto = { ...registerDto, companyId: undefined };
      prismaService.user.findUnique.mockResolvedValue(null);

      await expect(service.register(invalidDto as any)).rejects.toThrow(BadRequestException);
      await expect(service.register(invalidDto as any)).rejects.toThrow(
        'Company ID is required for non-platform admin users'
      );
    });

    it('should throw error if platform admin has company ID', async () => {
      const invalidDto = { ...registerDto, role: Role.PLATFORM_ADMIN };
      prismaService.user.findUnique.mockResolvedValue(null);

      await expect(service.register(invalidDto)).rejects.toThrow(BadRequestException);
      await expect(service.register(invalidDto)).rejects.toThrow(
        'Platform admins should not have a company ID'
      );
    });

    it('should allow platform admin registration without company ID', async () => {
      const platformAdminDto = {
        ...registerDto,
        role: Role.PLATFORM_ADMIN,
        companyId: undefined,
      };

      prismaService.user.findUnique.mockResolvedValue(null);
      (bcrypt.hash as jest.Mock).mockResolvedValue('$2b$10$hashedpassword');
      prismaService.user.create.mockResolvedValue({
        ...mockUser,
        role: Role.PLATFORM_ADMIN,
        companyId: null,
      } as any);

      const result = await service.register(platformAdminDto as any);

      expect(result.success).toBe(true);
      expect(result.user.role).toBe(Role.PLATFORM_ADMIN);
    });
  });

  describe('login', () => {
    const loginDto = {
      email: 'test@example.com',
      password: 'Password123!',
    };

    it('should successfully login with valid credentials', async () => {
      prismaService.user.findUnique.mockResolvedValue(mockUser as any);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      prismaService.user.update.mockResolvedValue(mockUser as any);
      jwtService.sign.mockReturnValueOnce('access-token').mockReturnValueOnce('refresh-token');
      prismaService.refreshToken.create.mockResolvedValue({
        id: 'token-123',
        userId: mockUser.id,
        token: 'refresh-token',
        expiresAt: new Date(),
        createdAt: new Date(),
      } as any);

      const result = await service.login(loginDto);

      expect(result.accessToken).toBe('access-token');
      expect(result.refreshToken).toBe('refresh-token');
      expect(result.user.id).toBe(mockUser.id);
      expect(result.user.email).toBe(mockUser.email);
      expect(prismaService.user.update).toHaveBeenCalledWith({
        where: { id: mockUser.id },
        data: { lastLoginAt: expect.any(Date) },
      });
      expect(prismaService.refreshToken.create).toHaveBeenCalled();
    });

    it('should throw error if user not found', async () => {
      prismaService.user.findUnique.mockResolvedValue(null);

      await expect(service.login(loginDto)).rejects.toThrow(UnauthorizedException);
      await expect(service.login(loginDto)).rejects.toThrow('Invalid credentials');
    });

    it('should throw error if user is inactive', async () => {
      const inactiveUser = { ...mockUser, isActive: false };
      prismaService.user.findUnique.mockResolvedValue(inactiveUser as any);

      await expect(service.login(loginDto)).rejects.toThrow(UnauthorizedException);
      await expect(service.login(loginDto)).rejects.toThrow('Invalid credentials');
    });

    it('should throw error if password is invalid', async () => {
      prismaService.user.findUnique.mockResolvedValue(mockUser as any);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(service.login(loginDto)).rejects.toThrow(UnauthorizedException);
      await expect(service.login(loginDto)).rejects.toThrow('Invalid credentials');
    });
  });

  describe('refreshToken', () => {
    const refreshToken = 'valid-refresh-token';
    const mockTokenRecord = {
      id: 'token-123',
      userId: mockUser.id,
      token: refreshToken,
      expiresAt: new Date(Date.now() + 86400000), // expires tomorrow
      createdAt: new Date(),
    };

    it('should successfully refresh tokens with valid refresh token', async () => {
      jwtService.verify.mockReturnValue({ sub: mockUser.id });
      prismaService.refreshToken.findUnique.mockResolvedValue(mockTokenRecord as any);
      prismaService.user.findUnique.mockResolvedValue(mockUser as any);
      prismaService.refreshToken.delete.mockResolvedValue(mockTokenRecord as any);
      jwtService.sign.mockReturnValueOnce('new-access-token').mockReturnValueOnce('new-refresh-token');
      prismaService.refreshToken.create.mockResolvedValue({
        ...mockTokenRecord,
        token: 'new-refresh-token',
      } as any);

      const result = await service.refreshToken(refreshToken);

      expect(result.accessToken).toBe('new-access-token');
      expect(result.refreshToken).toBe('new-refresh-token');
      expect(prismaService.refreshToken.delete).toHaveBeenCalledWith({
        where: { id: mockTokenRecord.id },
      });
      expect(prismaService.refreshToken.create).toHaveBeenCalled();
    });

    it('should throw error if refresh token is invalid', async () => {
      jwtService.verify.mockImplementation(() => {
        throw new Error('Invalid token');
      });

      await expect(service.refreshToken(refreshToken)).rejects.toThrow(UnauthorizedException);
      await expect(service.refreshToken(refreshToken)).rejects.toThrow('Invalid refresh token');
    });

    it('should throw error if refresh token not found in database', async () => {
      jwtService.verify.mockReturnValue({ sub: mockUser.id });
      prismaService.refreshToken.findUnique.mockResolvedValue(null);

      await expect(service.refreshToken(refreshToken)).rejects.toThrow(UnauthorizedException);
      await expect(service.refreshToken(refreshToken)).rejects.toThrow('Invalid refresh token');
    });

    it('should throw error if refresh token is expired', async () => {
      const expiredToken = {
        ...mockTokenRecord,
        expiresAt: new Date(Date.now() - 86400000), // expired yesterday
      };

      jwtService.verify.mockReturnValue({ sub: mockUser.id });
      prismaService.refreshToken.findUnique.mockResolvedValue(expiredToken as any);
      prismaService.refreshToken.delete.mockResolvedValue(expiredToken as any);

      await expect(service.refreshToken(refreshToken)).rejects.toThrow(UnauthorizedException);
      expect(prismaService.refreshToken.delete).toHaveBeenCalled();
    });

    it('should throw error if user not found or inactive', async () => {
      jwtService.verify.mockReturnValue({ sub: mockUser.id });
      prismaService.refreshToken.findUnique.mockResolvedValue(mockTokenRecord as any);
      prismaService.user.findUnique.mockResolvedValue(null);

      await expect(service.refreshToken(refreshToken)).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('logout', () => {
    it('should successfully logout user and delete all refresh tokens', async () => {
      prismaService.refreshToken.deleteMany.mockResolvedValue({ count: 2 } as any);

      const result = await service.logout(mockUser.id);

      expect(result.success).toBe(true);
      expect(result.message).toBe('Logged out successfully');
      expect(prismaService.refreshToken.deleteMany).toHaveBeenCalledWith({
        where: { userId: mockUser.id },
      });
    });

    it('should succeed even if no tokens to delete', async () => {
      prismaService.refreshToken.deleteMany.mockResolvedValue({ count: 0 } as any);

      const result = await service.logout(mockUser.id);

      expect(result.success).toBe(true);
    });
  });
});
