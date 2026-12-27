import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from './auth.service';
import { environment } from '../../../environments/environment';

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])]
    });
    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('should persist token and user signal on login', () => {
    service.login({ email: 'user@example.com', password: 'Password123!' }).subscribe((user) => {
      expect(user.email).toBe('user@example.com');
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/login`);
    expect(req.request.method).toBe('POST');

    req.flush({
      success: true,
      data: {
        accessToken: 'jwt.token.value',
        user: {
          id: '123',
          name: 'Test User',
          email: 'user@example.com',
          role: 'user',
          isActive: true,
          lastLoginAt: null,
          createdAt: '',
          updatedAt: ''
        }
      }
    });

    expect(service.isAuthenticated()).toBeTrue();
    expect(service.isAdmin()).toBeFalse();
    expect(service.getAccessToken()).toBe('jwt.token.value');
  });
});
