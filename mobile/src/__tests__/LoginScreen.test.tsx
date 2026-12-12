import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { LoginScreen } from '../screens/LoginScreen';

const mockNavigate = jest.fn();

describe('LoginScreen', () => {
  it('validates email format before calling login API', () => {
    const { getByPlaceholderText, getByText } = render(
      <LoginScreen
        navigation={{ navigate: mockNavigate } as never}
        route={{ key: 'Login', name: 'Login' } as never}
      />
    );

    fireEvent.changeText(getByPlaceholderText('you@example.com'), 'invalid-email');
    fireEvent.changeText(getByPlaceholderText('Enter password'), 'secret123');
    fireEvent.press(getByText('Sign In'));

    expect(getByText('Please enter a valid email address')).toBeTruthy();
  });
});
