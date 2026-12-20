package com.hainam.worksphere.auth.service;

import com.hainam.worksphere.BaseUnitTest;
import com.hainam.worksphere.TestFixtures;
import com.hainam.worksphere.auth.domain.RefreshToken;
import com.hainam.worksphere.auth.dto.request.LoginRequest;
import com.hainam.worksphere.auth.dto.request.RefreshTokenRequest;
import com.hainam.worksphere.auth.dto.request.RegisterRequest;
import com.hainam.worksphere.auth.dto.response.AuthenticationResponse;
import com.hainam.worksphere.auth.dto.response.TokenResponse;
import com.hainam.worksphere.auth.mapper.AuthMapper;
import com.hainam.worksphere.auth.mapper.AuthResponseMapper;
import com.hainam.worksphere.auth.mapper.UserAuthorizationMapper;
import com.hainam.worksphere.auth.security.UserPrincipal;
import com.hainam.worksphere.auth.util.JwtUtil;
import com.hainam.worksphere.authorization.domain.Role;
import com.hainam.worksphere.authorization.repository.RoleRepository;
import com.hainam.worksphere.authorization.service.AuthorizationService;
import com.hainam.worksphere.authorization.service.UserRoleService;
import com.hainam.worksphere.employee.domain.Employee;
import com.hainam.worksphere.employee.repository.EmployeeRepository;
import com.hainam.worksphere.shared.exception.EmailAlreadyExistsException;
import com.hainam.worksphere.shared.exception.InvalidCredentialsException;
import com.hainam.worksphere.shared.exception.InvalidTokenException;
import com.hainam.worksphere.shared.exception.OAuth2ValidationException;
import com.hainam.worksphere.shared.exception.RefreshTokenException;
import com.hainam.worksphere.shared.exception.UserNotFoundException;
import com.hainam.worksphere.user.domain.User;
import com.hainam.worksphere.user.dto.response.UserWithAuthorizationResponse;
import com.hainam.worksphere.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Collections;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.junit.jupiter.api.Assertions.assertAll;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

@DisplayName("AuthenticationService Tests")
class AuthenticationServiceTest extends BaseUnitTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private JwtUtil jwtUtil;

    @Mock
    private AuthenticationManager authenticationManager;

    @Mock
    private RefreshTokenService refreshTokenService;

    @Mock
    private AuthMapper authMapper;

    @Mock
    private AuthResponseMapper authResponseMapper;

    @Mock
    private AuthorizationService authorizationService;

    @Mock
    private UserAuthorizationMapper userAuthorizationMapper;

    @Mock
    private UserRoleService userRoleService;

    @Mock
    private RoleRepository roleRepository;

    @Mock
    private EmployeeRepository employeeRepository;

    @InjectMocks
    private AuthenticationService authenticationService;

    private User testUser;
    private RegisterRequest registerRequest;
    private LoginRequest loginRequest;
    private RefreshToken testRefreshToken;
    private AuthenticationResponse authResponse;
    private UserPrincipal testUserPrincipal;
        private Employee testEmployee;

    @BeforeEach
    void setUp() {
        testUser = TestFixtures.createTestUser();
        testRefreshToken = TestFixtures.createTestRefreshToken();
        testUserPrincipal = UserPrincipal.create(testUser);
        testEmployee = Employee.builder()
                .id(UUID.randomUUID())
                .user(testUser)
                .firstName("John")
                .lastName("Doe")
                .fullName("Doe John")
                .email(testUser.getEmail())
                .build();

        registerRequest = new RegisterRequest();
        registerRequest.setEmail(TEST_EMAIL);
        registerRequest.setPassword(TEST_PASSWORD);
        registerRequest.setGivenName("John");
        registerRequest.setFamilyName("Doe");

        loginRequest = new LoginRequest();
        loginRequest.setEmail(TEST_EMAIL);
        loginRequest.setPassword(TEST_PASSWORD);


        authResponse = AuthenticationResponse.builder()
                .accessToken("access-token")
                .refreshToken("refresh-token")
                .expiresIn(3600L)
                .user(mock(UserWithAuthorizationResponse.class))
                .build();
    }

    @Test
    @DisplayName("Should register user successfully")
    void shouldRegisterUserSuccessfully() {
        // Given
        when(userRepository.existsActiveByEmail(TEST_EMAIL)).thenReturn(false);
        when(authMapper.toUser(registerRequest)).thenReturn(testUser);
        when(passwordEncoder.encode(TEST_PASSWORD)).thenReturn("encodedPassword");
        when(userRepository.save(any(User.class))).thenReturn(testUser);
        when(employeeRepository.findActiveByUserId(testUser.getId())).thenReturn(Optional.empty());
        when(employeeRepository.save(any(Employee.class))).thenReturn(testEmployee);
        when(authorizationService.getUserRoles(testUser.getId())).thenReturn(Collections.emptyList());
        when(authorizationService.getUserPermissions(testUser.getId())).thenReturn(Collections.emptyList());
        when(jwtUtil.generateAccessToken(any(UserPrincipal.class))).thenReturn("access-token");
        when(jwtUtil.getAccessTokenExpiration()).thenReturn(3600000L);
        when(refreshTokenService.createRefreshToken(testUser)).thenReturn("refresh-token");
        when(userAuthorizationMapper.toUserWithAuthorizationResponse(any(), any(), any(), any()))
                .thenReturn(mock(UserWithAuthorizationResponse.class));
        when(authResponseMapper.toAuthenticationResponse(anyString(), anyString(), any(Long.class), any()))
                .thenReturn(authResponse);

        // When
        AuthenticationResponse result = authenticationService.register(registerRequest);

        // Then
        assertAll(
            () -> assertThat(result).isNotNull(),
            () -> verify(userRepository).existsActiveByEmail(TEST_EMAIL),
            () -> verify(authMapper).toUser(registerRequest),
            () -> verify(passwordEncoder).encode(TEST_PASSWORD),
            () -> verify(userRepository, times(2)).save(any(User.class)),
            () -> verify(jwtUtil).generateAccessToken(any(UserPrincipal.class)),
            () -> verify(refreshTokenService).createRefreshToken(testUser)
        );
    }

    @Test
    @DisplayName("Should throw EmailAlreadyExistsException when email exists")
    void shouldThrowEmailAlreadyExistsExceptionWhenEmailExists() {
        // Given
        when(userRepository.existsActiveByEmail(TEST_EMAIL)).thenReturn(true);

        // When & Then
        assertThatThrownBy(() -> authenticationService.register(registerRequest))
                .isInstanceOf(EmailAlreadyExistsException.class);

        verify(userRepository).existsActiveByEmail(TEST_EMAIL);
        verifyNoInteractions(authMapper, passwordEncoder);
        verify(userRepository, never()).save(any(User.class));
    }

    @Test
    @DisplayName("Should login user successfully")
    void shouldLoginUserSuccessfully() {
        // Given
        Authentication authentication = mock(Authentication.class);
        when(authentication.getPrincipal()).thenReturn(testUserPrincipal);
        when(authenticationManager.authenticate(any(UsernamePasswordAuthenticationToken.class)))
                .thenReturn(authentication);
        when(userRepository.findActiveById(testUser.getId())).thenReturn(Optional.of(testUser));
        when(authorizationService.getUserRoles(testUser.getId())).thenReturn(Collections.emptyList());
        when(authorizationService.getUserPermissions(testUser.getId())).thenReturn(Collections.emptyList());
        when(jwtUtil.generateAccessToken(any(UserPrincipal.class))).thenReturn("access-token");
        when(jwtUtil.getAccessTokenExpiration()).thenReturn(3600000L);
        when(refreshTokenService.createRefreshToken(testUser)).thenReturn("refresh-token");
        when(employeeRepository.findActiveByUserId(testUser.getId())).thenReturn(Optional.of(testEmployee));
        when(userAuthorizationMapper.toUserWithAuthorizationResponse(any(), any(), any(), any()))
                .thenReturn(mock(UserWithAuthorizationResponse.class));
        when(authResponseMapper.toAuthenticationResponse(anyString(), anyString(), any(Long.class), any()))
                .thenReturn(authResponse);

        // When
        AuthenticationResponse result = authenticationService.login(loginRequest);

        // Then
        assertAll(
            () -> assertThat(result).isNotNull(),
            () -> verify(authenticationManager).authenticate(any(UsernamePasswordAuthenticationToken.class)),
            () -> verify(userRepository).findActiveById(testUser.getId()),
            () -> verify(jwtUtil).generateAccessToken(any(UserPrincipal.class)),
            () -> verify(refreshTokenService).createRefreshToken(testUser)
        );
    }

    @Test
    @DisplayName("Should throw InvalidCredentialsException for bad credentials")
    void shouldThrowInvalidCredentialsExceptionForBadCredentials() {
        // Given
        when(authenticationManager.authenticate(any(UsernamePasswordAuthenticationToken.class)))
                .thenThrow(new BadCredentialsException("Bad credentials"));

        // When & Then
        assertThatThrownBy(() -> authenticationService.login(loginRequest))
                .isInstanceOf(InvalidCredentialsException.class);

        verify(authenticationManager).authenticate(any(UsernamePasswordAuthenticationToken.class));
        verifyNoInteractions(jwtUtil, refreshTokenService);
    }

    @Test
    @DisplayName("Should assign default USER role and swallow role assignment errors during register")
    void shouldHandleDefaultRoleAssignmentFailureGracefullyOnRegister() {
        // Given
        Role userRole = TestFixtures.createTestRole();
        userRole.setCode("USER");

        when(userRepository.existsActiveByEmail(TEST_EMAIL)).thenReturn(false);
        when(authMapper.toUser(registerRequest)).thenReturn(testUser);
        when(passwordEncoder.encode(TEST_PASSWORD)).thenReturn("encodedPassword");
        when(userRepository.save(any(User.class))).thenReturn(testUser);
        when(employeeRepository.findActiveByUserId(testUser.getId())).thenReturn(Optional.of(testEmployee));
        when(roleRepository.findByCode("USER")).thenReturn(Optional.of(userRole));
        doThrow(new RuntimeException("Role assignment failure"))
                .when(userRoleService).assignRoleToUser(testUser.getId(), userRole.getId());
        when(authorizationService.getUserRoles(testUser.getId())).thenReturn(Collections.emptyList());
        when(authorizationService.getUserPermissions(testUser.getId())).thenReturn(Collections.emptyList());
        when(jwtUtil.generateAccessToken(any(UserPrincipal.class))).thenReturn("access-token");
        when(jwtUtil.getAccessTokenExpiration()).thenReturn(3600000L);
        when(refreshTokenService.createRefreshToken(testUser)).thenReturn("refresh-token");
        when(userAuthorizationMapper.toUserWithAuthorizationResponse(any(), any(), any(), any()))
                .thenReturn(mock(UserWithAuthorizationResponse.class));
        when(authResponseMapper.toAuthenticationResponse(anyString(), anyString(), any(Long.class), any()))
                .thenReturn(authResponse);

        // When
        AuthenticationResponse result = authenticationService.register(registerRequest);

        // Then
        assertThat(result).isNotNull();
        verify(userRoleService).assignRoleToUser(testUser.getId(), userRole.getId());
    }

    @Test
    @DisplayName("Should throw UserNotFoundException when authenticated user is not active on login")
    void shouldThrowUserNotFoundOnLoginWhenActiveUserMissing() {
        // Given
        Authentication authentication = mock(Authentication.class);
        when(authentication.getPrincipal()).thenReturn(testUserPrincipal);
        when(authenticationManager.authenticate(any(UsernamePasswordAuthenticationToken.class)))
                .thenReturn(authentication);
        when(userRepository.findActiveById(testUser.getId())).thenReturn(Optional.empty());

        // When & Then
        assertThatThrownBy(() -> authenticationService.login(loginRequest))
                .isInstanceOf(UserNotFoundException.class);
    }

    @Test
    @DisplayName("Should refresh access token successfully")
    void shouldRefreshTokenSuccessfully() {
        // Given
        testRefreshToken.setUser(testUser);
        String rawRefreshToken = "raw-refresh-token";
        RefreshTokenRequest request = new RefreshTokenRequest();
        request.setRefreshToken(rawRefreshToken);
        TokenResponse tokenResponse = TokenResponse.builder().accessToken("new-access").expiresIn(3600L).build();

        when(refreshTokenService.findByToken(rawRefreshToken)).thenReturn(Optional.of(testRefreshToken));
        when(refreshTokenService.verifyExpiration(testRefreshToken)).thenReturn(testRefreshToken);
        when(refreshTokenService.rotateToken(testRefreshToken)).thenReturn("rotated-refresh-token");
        when(userRepository.findActiveById(testUser.getId())).thenReturn(Optional.of(testUser));
        when(authorizationService.getUserRoles(testUser.getId())).thenReturn(Collections.emptyList());
        when(authorizationService.getUserPermissions(testUser.getId())).thenReturn(Collections.emptyList());
        when(jwtUtil.generateAccessToken(any(UserPrincipal.class))).thenReturn("new-access");
        when(jwtUtil.getAccessTokenExpiration()).thenReturn(3600000L);
        when(employeeRepository.findActiveByUserId(testUser.getId())).thenReturn(Optional.of(testEmployee));
        when(userAuthorizationMapper.toUserWithAuthorizationResponse(any(), any(), any(), any()))
                .thenReturn(mock(UserWithAuthorizationResponse.class));
        when(authResponseMapper.toTokenResponse(eq("new-access"), eq("rotated-refresh-token"), eq(3600L), any()))
                .thenReturn(tokenResponse);

        // When
        TokenResponse result = authenticationService.refreshToken(request);

        // Then
        assertThat(result).isNotNull();
        assertThat(result.getAccessToken()).isEqualTo("new-access");
    }

    @Test
    @DisplayName("Should throw RefreshTokenException when refresh token not found")
    void shouldThrowRefreshTokenExceptionWhenTokenNotFound() {
        RefreshTokenRequest request = new RefreshTokenRequest();
        request.setRefreshToken("missing-token");
        when(refreshTokenService.findByToken("missing-token")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> authenticationService.refreshToken(request))
                .isInstanceOf(RefreshTokenException.class);
    }

    @Test
    @DisplayName("Should throw RefreshTokenException when user deactivated during refresh")
    void shouldThrowRefreshTokenExceptionWhenUserDeactivated() {
        testRefreshToken.setUser(testUser);
        String rawRefreshToken = "raw-refresh-token";
        RefreshTokenRequest request = new RefreshTokenRequest();
        request.setRefreshToken(rawRefreshToken);

        when(refreshTokenService.findByToken(rawRefreshToken)).thenReturn(Optional.of(testRefreshToken));
        when(refreshTokenService.verifyExpiration(testRefreshToken)).thenReturn(testRefreshToken);
        when(userRepository.findActiveById(testUser.getId())).thenReturn(Optional.empty());

        assertThatThrownBy(() -> authenticationService.refreshToken(request))
                .isInstanceOf(RefreshTokenException.class)
                .hasMessageContaining("deactivated or deleted");
    }

    @Test
    @DisplayName("Should revoke refresh token on logout when found and ignore when missing")
    void shouldHandleLogoutBothPresentAndMissing() {
        when(refreshTokenService.findByToken("valid-token")).thenReturn(Optional.of(testRefreshToken));
        when(refreshTokenService.findByToken("missing-token")).thenReturn(Optional.empty());

        authenticationService.logout("valid-token");
        authenticationService.logout("missing-token");

        verify(refreshTokenService, times(1)).revokeToken(testRefreshToken);
    }

    @Test
    @DisplayName("Should revoke all user tokens on logoutAll and throw when user missing")
    void shouldHandleLogoutAllSuccessAndUserNotFound() {
        when(userRepository.findActiveById(testUser.getId())).thenReturn(Optional.of(testUser));
        authenticationService.logoutAll(testUserPrincipal);
        verify(refreshTokenService).revokeByUser(testUser);

        when(userRepository.findActiveById(testUser.getId())).thenReturn(Optional.empty());
        assertThatThrownBy(() -> authenticationService.logoutAll(testUserPrincipal))
                .isInstanceOf(UserNotFoundException.class);
    }

    @Test
    @DisplayName("Should throw OAuth2ValidationException when required Google OAuth2 parameters are blank")
    void shouldThrowOAuth2ValidationExceptionForMissingParams() {
        assertAll(
            () -> assertThatThrownBy(() -> authenticationService.processGoogleOAuth2Login("  ", "Name", "gid", "John", "Doe"))
                    .isInstanceOf(OAuth2ValidationException.class).hasMessageContaining("Email"),
            () -> assertThatThrownBy(() -> authenticationService.processGoogleOAuth2Login("a@b.com", "Name", "", "John", "Doe"))
                    .isInstanceOf(OAuth2ValidationException.class).hasMessageContaining("Google ID"),
            () -> assertThatThrownBy(() -> authenticationService.processGoogleOAuth2Login("a@b.com", "Name", "gid", null, "Doe"))
                    .isInstanceOf(OAuth2ValidationException.class).hasMessageContaining("Given name"),
            () -> assertThatThrownBy(() -> authenticationService.processGoogleOAuth2Login("a@b.com", "Name", "gid", "John", "  "))
                    .isInstanceOf(OAuth2ValidationException.class).hasMessageContaining("Family name")
        );
    }

    @Test
    @DisplayName("Should create new user and employee during Google OAuth2 login")
    void shouldProcessGoogleOAuth2LoginForNewUser() {
        when(userRepository.findActiveByEmail(TEST_EMAIL)).thenReturn(Optional.empty());
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            if (u.getId() == null) u.setId(testUser.getId());
            return u;
        });
        when(employeeRepository.findActiveByUserId(testUser.getId())).thenReturn(Optional.empty());
        when(employeeRepository.save(any(Employee.class))).thenReturn(testEmployee);
        when(roleRepository.findByCode("USER")).thenReturn(Optional.empty());
        when(authorizationService.getUserRoles(testUser.getId())).thenReturn(Collections.emptyList());
        when(authorizationService.getUserPermissions(testUser.getId())).thenReturn(Collections.emptyList());
        when(jwtUtil.generateAccessToken(any(UserPrincipal.class))).thenReturn("access-token");
        when(jwtUtil.getAccessTokenExpiration()).thenReturn(3600000L);
        when(refreshTokenService.createRefreshToken(any(User.class))).thenReturn("refresh-token");
        when(userAuthorizationMapper.toUserWithAuthorizationResponse(any(), any(), any(), any()))
                .thenReturn(mock(UserWithAuthorizationResponse.class));
        when(authResponseMapper.toAuthenticationResponse(anyString(), anyString(), any(Long.class), any()))
                .thenReturn(authResponse);

        AuthenticationResponse result = authenticationService.processGoogleOAuth2Login(
                TEST_EMAIL, "John Doe", "google-123", "John", "Doe");

        assertThat(result).isNotNull();
        verify(userRepository, times(2)).save(any(User.class));
        verify(employeeRepository).save(any(Employee.class));
    }

    @Test
    @DisplayName("Should update googleId for existing user during Google OAuth2 login")
    void shouldUpdateGoogleIdForExistingUserOnOAuth2Login() {
        testUser.setGoogleId(null);
        when(userRepository.findActiveByEmail(TEST_EMAIL)).thenReturn(Optional.of(testUser));
        when(userRepository.save(any(User.class))).thenReturn(testUser);
        when(authorizationService.getUserRoles(testUser.getId())).thenReturn(Collections.emptyList());
        when(authorizationService.getUserPermissions(testUser.getId())).thenReturn(Collections.emptyList());
        when(jwtUtil.generateAccessToken(any(UserPrincipal.class))).thenReturn("access-token");
        when(jwtUtil.getAccessTokenExpiration()).thenReturn(3600000L);
        when(refreshTokenService.createRefreshToken(testUser)).thenReturn("refresh-token");
        when(employeeRepository.findActiveByUserId(testUser.getId())).thenReturn(Optional.of(testEmployee));
        when(userAuthorizationMapper.toUserWithAuthorizationResponse(any(), any(), any(), any()))
                .thenReturn(mock(UserWithAuthorizationResponse.class));
        when(authResponseMapper.toAuthenticationResponse(anyString(), anyString(), any(Long.class), any()))
                .thenReturn(authResponse);

        AuthenticationResponse result = authenticationService.processGoogleOAuth2Login(
                TEST_EMAIL, "John Doe", "google-new", "John", "Doe");

        assertAll(
            () -> assertThat(result).isNotNull(),
            () -> assertThat(testUser.getGoogleId()).isEqualTo("google-new"),
            () -> verify(userRepository, times(1)).save(testUser)
        );
    }

    @Test
    @DisplayName("Should validate access token successfully and handle missing user or invalid token")
    void shouldValidateAccessTokenAllBranches() {
        // Valid branch
        when(jwtUtil.extractUsername("good-token")).thenReturn(testUser.getEmail());
        when(userRepository.findActiveByEmail(testUser.getEmail())).thenReturn(Optional.of(testUser));
        when(authorizationService.getUserRoles(testUser.getId())).thenReturn(Collections.emptyList());
        when(authorizationService.getUserPermissions(testUser.getId())).thenReturn(Collections.emptyList());
        when(jwtUtil.isTokenValid(eq("good-token"), any(UserPrincipal.class))).thenReturn(true);

        UserPrincipal principal = authenticationService.validateAccessToken("good-token");
        assertThat(principal.getEmail()).isEqualTo(testUser.getEmail());

        // Invalid token branch
        when(jwtUtil.isTokenValid(eq("good-token"), any(UserPrincipal.class))).thenReturn(false);
        assertThatThrownBy(() -> authenticationService.validateAccessToken("good-token"))
                .isInstanceOf(InvalidTokenException.class);

        // User not found branch
        when(userRepository.findActiveByEmail(testUser.getEmail())).thenReturn(Optional.empty());
        assertThatThrownBy(() -> authenticationService.validateAccessToken("good-token"))
                .isInstanceOf(UserNotFoundException.class);
    }
}
