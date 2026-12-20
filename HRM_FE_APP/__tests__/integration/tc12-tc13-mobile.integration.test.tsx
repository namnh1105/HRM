import React from 'react';
import { render, fireEvent, waitFor, act, cleanup } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { useNavigation } from '@react-navigation/native';
import Toast from 'react-native-toast-message';
import fs from 'fs';
import path from 'path';

import authReducer from '@/store/slices/authSlice';
import { notificationApi } from '@/store/api/notificationApi';
import { attendanceApi } from '@/store/api/attendanceApi';
import { employeeApi } from '@/store/api/employeeApi';
import { setAccessToken } from '@/services/tokenStorage';
import { useSSE } from '@/hooks/useSSE';
import BottomNavbar from '@/components/BottomNavbar';
import Notifications from '@/screens/Notifications';
import FaceRegistration from '@/screens/FaceRegistration';

type ListenerMap = Record<string, Array<(ev: any) => void>>;
class MockEventSource {
  static instances: MockEventSource[] = [];
  url: string;
  options: any;
  onopen: (() => void) | null = null;
  onerror: ((err: any) => void) | null = null;
  listeners: ListenerMap = {};
  closed = false;

  constructor(url: string, options?: any) {
    this.url = url;
    this.options = options;
    MockEventSource.instances.push(this);
  }

  addEventListener(type: string, cb: (ev: any) => void) {
    if (!this.listeners[type]) this.listeners[type] = [];
    this.listeners[type].push(cb);
  }

  emit(type: string, data: any) {
    const payload = typeof data === 'string' ? data : JSON.stringify(data);
    (this.listeners[type] || []).forEach((cb) => cb({ data: payload }));
  }

  close() {
    this.closed = true;
  }

  static latestActive(): MockEventSource {
    const active = [...MockEventSource.instances].reverse().find((i) => !i.closed);
    return active || MockEventSource.instances[MockEventSource.instances.length - 1];
  }
}

jest.mock('react-native-sse', () => ({
  __esModule: true,
  default: jest.fn().mockImplementation((url: string, options?: any) => new MockEventSource(url, options)),
}));

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function createTestStore() {
  return configureStore({
    reducer: {
      auth: authReducer,
      [notificationApi.reducerPath]: notificationApi.reducer,
      [attendanceApi.reducerPath]: attendanceApi.reducer,
      [employeeApi.reducerPath]: employeeApi.reducer,
    },
    preloadedState: {
      auth: {
        user: {
          id: 'user-emp-01',
          email: 'tester2@worksphere.com',
          fullName: 'An Nguyen',
          roles: ['USER'],
          permissions: ['attendance:view', 'attendance:create'],
        } as any,
        accessToken: 'mock-jwt-token',
        isAuthenticated: true,
        isLoading: false,
        roles: ['USER'],
        permissions: ['attendance:view', 'attendance:create'],
      },
    },
    middleware: (getDefault) =>
      getDefault({ serializableCheck: false })
        .concat(notificationApi.middleware)
        .concat(attendanceApi.middleware)
        .concat(employeeApi.middleware),
  });
}

const SSEConsumer: React.FC = () => {
  useSSE();
  return null;
};

describe('TC12 & TC13.1.4 - Kiểm thử tích hợp Mobile App (HRM_FE_APP: Notifications, SSE/FCM, BottomNavbar & FaceStatus)', () => {
  const mockNavigate = jest.fn();
  const mockGoBack = jest.fn();
  let activeStore: ReturnType<typeof createTestStore> | null = null;

  beforeEach(() => {
    jest.clearAllMocks();
    MockEventSource.instances = [];
    setAccessToken('mock-jwt-token');
    (useNavigation as jest.Mock).mockReturnValue({
      navigate: mockNavigate,
      goBack: mockGoBack,
    });
  });

  afterEach(() => {
    cleanup();
    if (activeStore) {
      activeStore.dispatch(notificationApi.util.resetApiState());
      activeStore.dispatch(attendanceApi.util.resetApiState());
      activeStore.dispatch(employeeApi.util.resetApiState());
      activeStore = null;
    }
  });

  test('TC12.1.1 - Nhận thông báo đẩy trên điện thoại (màn hình khóa / chạy ngầm FCM) khi đơn nghỉ phép được duyệt', async () => {
    let unreadCount = 0;
    global.fetch = jest.fn(async (input: any) => {
      const url = String(typeof input === 'string' ? input : input?.url || '');
      if (url.includes('/notifications/unread-count')) {
        return jsonResponse({ success: true, data: unreadCount });
      }
      return jsonResponse({ success: true, data: { content: [], last: true } });
    }) as any;

    activeStore = createTestStore();
    render(
      <Provider store={activeStore}>
        <SSEConsumer />
      </Provider>
    );

    await waitFor(() => expect(MockEventSource.instances.length).toBeGreaterThanOrEqual(1));
    const es = MockEventSource.latestActive();

    act(() => {
      unreadCount = 1;
      es.emit('NOTIFICATION', {
        id: 'notif-1211',
        type: 'LEAVE_APPROVED',
        title: 'Leave Request Approved',
        message: 'Your leave request for 2026-10-15 to 2026-10-16 has been approved by HR Manager.',
        isRead: false,
      });
    });

    expect(Toast.show).toHaveBeenCalledWith(
      expect.objectContaining({
        text1: 'Leave Request Approved',
        text2: expect.stringContaining('approved by HR Manager'),
        position: 'top',
      })
    );

    // Kỳ vọng TC12.1.1: Có đăng ký Push Notification nền (FCM / expo-notifications) hoặc mount listener trong src/App.tsx để nhận thông báo khi khóa màn hình
    const appSource = fs.readFileSync(path.resolve(__dirname, '../../src/App.tsx'), 'utf8');
    const hasBackgroundPushOrMountedSse =
      appSource.includes('expo-notifications') ||
      appSource.includes('messaging') ||
      appSource.includes('useSSE');
    expect(hasBackgroundPushOrMountedSse).toBe(true);
  });

  test('TC12.1.2 - Nhận thông báo đẩy khi đơn nghỉ phép bị từ chối hiển thị tiêu đề và lý do từ chối', async () => {
    global.fetch = jest.fn(async () =>
      jsonResponse({ success: true, data: { content: [], last: true } })
    ) as any;

    activeStore = createTestStore();
    render(
      <Provider store={activeStore}>
        <SSEConsumer />
      </Provider>
    );

    await waitFor(() => expect(MockEventSource.instances.length).toBeGreaterThanOrEqual(1));
    const es = MockEventSource.latestActive();

    // Payload thực tế do HRM_BE LeaveRequestService phát ra khi từ chối đơn (không đính kèm approverComment)
    act(() => {
      es.emit('NOTIFICATION', {
        id: 'notif-1212',
        type: 'LEAVE_REJECTED',
        title: 'Leave Request Rejected',
        message: 'Your leave request for 2026-10-20 to 2026-10-20 has been rejected by HR Manager.',
        isRead: false,
      });
    });

    expect(Toast.show).toHaveBeenCalledWith(
      expect.objectContaining({
        text1: 'Leave Request Rejected',
      })
    );
    const toastArg = (Toast.show as jest.Mock).mock.calls[0][0];
    // Kỳ vọng TC12.1.2: Nội dung thông báo hiển thị lý do từ chối ("Trùng lịch họp")
    expect(toastArg.text2).toContain('Trùng lịch họp');
  });

  test('TC12.1.3 - Bấm vào banner thông báo đẩy tự động điều hướng tới màn hình Notifications', async () => {
    global.fetch = jest.fn(async () =>
      jsonResponse({ success: true, data: { content: [], last: true } })
    ) as any;

    activeStore = createTestStore();
    render(
      <Provider store={activeStore}>
        <SSEConsumer />
      </Provider>
    );

    await waitFor(() => expect(MockEventSource.instances.length).toBeGreaterThanOrEqual(1));
    act(() => {
      MockEventSource.latestActive().emit('NOTIFICATION', {
        id: 'notif-1213',
        type: 'LEAVE_APPROVED',
        title: 'Leave Request Approved',
        message: 'Approved',
        isRead: false,
      });
    });

    const toastConfig = (Toast.show as jest.Mock).mock.calls[0][0];
    // Kỳ vọng TC12.1.3: Chạm vào banner thông báo đẩy kích hoạt navigation.navigate('Notifications')
    expect(typeof toastConfig.onPress).toBe('function');
    toastConfig.onPress();
    expect(mockNavigate).toHaveBeenCalledWith('Notifications');
  });

  test('TC12.2.1 (FE Mobile UI) - Hiển thị thông báo phiếu lương tháng mới (SALARY) với tiêu đề New Salary Slip và icon ví tiền (wallet)', async () => {
    global.fetch = jest.fn(async (input: any) => {
      const url = String(typeof input === 'string' ? input : input?.url || '');
      if (url.includes('/notifications/unread-count')) {
        return jsonResponse({ success: true, data: 1 });
      }
      return jsonResponse({
        success: true,
        data: {
          content: [
            {
              id: 'notif-salary-10',
              type: 'SALARY',
              title: 'New Salary Slip',
              message: 'Your salary slip for 10/2026 has been generated.',
              isRead: false,
              createdAt: '2026-10-31T10:00:00Z',
            },
          ],
          last: true,
        },
      });
    }) as any;

    activeStore = createTestStore();
    const { getByText, UNSAFE_getAllByType } = render(
      <Provider store={activeStore}>
        <Notifications />
      </Provider>
    );

    await waitFor(() => {
      expect(getByText('New Salary Slip')).toBeTruthy();
      expect(getByText('Your salary slip for 10/2026 has been generated.')).toBeTruthy();
    });

    const icons = UNSAFE_getAllByType('Ionicons' as any);
    const hasWalletIcon = icons.some((icon) => icon.props.name === 'wallet');
    expect(hasWalletIcon).toBe(true);
  });

  test('TC12.2.2 - Đồng bộ số lượng thông báo chưa đọc (Unread Badge) trên thanh BottomNavbar khi nhận event SSE', async () => {
    let serverUnread = 0;
    global.fetch = jest.fn(async (input: any) => {
      const url = String(typeof input === 'string' ? input : input?.url || '');
      if (url.includes('/notifications/unread-count')) {
        return jsonResponse({ success: true, data: serverUnread });
      }
      return jsonResponse({ success: true, data: { content: [], last: true } });
    }) as any;

    activeStore = createTestStore();
    const tabState: any = {
      index: 0,
      routes: [
        { key: 'Dashboard-1', name: 'Dashboard' },
        { key: 'LeaveRequest-1', name: 'LeaveRequest' },
        { key: 'Attendance-1', name: 'Attendance' },
        { key: 'Notifications-1', name: 'Notifications' },
        { key: 'Profile-1', name: 'Profile' },
      ],
    };
    const tabNav: any = {
      emit: jest.fn(() => ({ defaultPrevented: false })),
      navigate: mockNavigate,
    };

    const { queryByText, getByText } = render(
      <Provider store={activeStore}>
        <SSEConsumer />
        <BottomNavbar
          state={tabState}
          descriptors={{} as any}
          navigation={tabNav}
          insets={{ top: 0, bottom: 0, left: 0, right: 0 }}
        />
      </Provider>
    );

    await waitFor(() => expect(MockEventSource.instances.length).toBeGreaterThanOrEqual(1));
    expect(queryByText('3')).toBeNull();

    await act(async () => {
      serverUnread = 3;
      MockEventSource.latestActive().emit('NOTIFICATION', {
        id: 'notif-1222',
        type: 'LEAVE_APPROVED',
        title: 'Leave Request Approved',
        message: 'Approved',
        isRead: false,
      });
    });

    await waitFor(() => {
      expect(getByText('3')).toBeTruthy();
    });
  });

  test('TC12.2.3 - Thiết bị di động mất mạng (Offline -> Online) đồng bộ lại danh sách thông báo không bị mất dữ liệu', async () => {
    let isOnline = false;
    global.fetch = jest.fn(async (input: any) => {
      if (!isOnline) {
        throw new Error('Network request failed (Airplane Mode)');
      }
      const url = String(typeof input === 'string' ? input : input?.url || '');
      if (url.includes('/notifications/unread-count')) {
        return jsonResponse({ success: true, data: 1 });
      }
      return jsonResponse({
        success: true,
        data: {
          content: [
            {
              id: 'notif-offline-1',
              type: 'LEAVE_APPROVED',
              title: 'Leave Request Approved',
              message: 'Your leave request for 2026-11-05 to 2026-11-06 has been approved by Manager.',
              isRead: false,
              createdAt: '2026-11-01T09:00:00Z',
            },
          ],
          last: true,
        },
      });
    }) as any;

    activeStore = createTestStore();
    const { getByText } = render(
      <Provider store={activeStore}>
        <Notifications />
      </Provider>
    );

    await waitFor(() => {
      expect(getByText('Không thể tải thông báo')).toBeTruthy();
    });

    isOnline = true;
    fireEvent.press(getByText('Thử lại'));

    await waitFor(() => {
      expect(getByText('Leave Request Approved')).toBeTruthy();
      expect(getByText('1 chưa đọc')).toBeTruthy();
    });
  });

  test('TC13.1.4 (FE Mobile) - Màn hình FaceRegistration hiển thị trạng thái "Đã đăng ký khuôn mặt" khi registered = true', async () => {
    global.fetch = jest.fn(async (input: any) => {
      const url = String(typeof input === 'string' ? input : input?.url || '');
      if (url.includes('/face/status')) {
        return jsonResponse({
          success: true,
          data: { registered: true, employeeId: 'emp-tc13-01' },
        });
      }
      return jsonResponse({
        success: true,
        data: { id: 'emp-tc13-01', fullName: 'An Nguyen' },
      });
    }) as any;

    activeStore = createTestStore();
    const { getByText } = render(
      <Provider store={activeStore}>
        <FaceRegistration />
      </Provider>
    );

    await waitFor(() => {
      expect(getByText('Đã đăng ký khuôn mặt')).toBeTruthy();
    });
  });
});
