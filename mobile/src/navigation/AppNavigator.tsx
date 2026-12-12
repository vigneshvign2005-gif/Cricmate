import React from 'react';
import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Text } from 'react-native';
import { useAuthStore } from '../store/useAuthStore';
import { Colors } from '../theme/colors';
import { MainTabParamList, RootStackParamList } from './types';

import { SplashScreen } from '../screens/SplashScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { RegisterScreen } from '../screens/RegisterScreen';
import { ForgotPasswordScreen } from '../screens/ForgotPasswordScreen';
import { HomeDashboardScreen } from '../screens/HomeDashboardScreen';
import { UserProfileScreen } from '../screens/UserProfileScreen';
import { CreateTeamScreen } from '../screens/CreateTeamScreen';
import { TeamListScreen } from '../screens/TeamListScreen';
import { TeamDetailsScreen } from '../screens/TeamDetailsScreen';
import { AddPlayerScreen } from '../screens/AddPlayerScreen';
import { EditPlayerScreen } from '../screens/EditPlayerScreen';
import { PlayerProfileScreen } from '../screens/PlayerProfileScreen';
import { CreateTournamentScreen } from '../screens/CreateTournamentScreen';
import { TournamentListScreen } from '../screens/TournamentListScreen';
import { TournamentDetailsScreen } from '../screens/TournamentDetailsScreen';
import { RegisterTeamScreen } from '../screens/RegisterTeamScreen';
import { RegisteredTeamsScreen } from '../screens/RegisteredTeamsScreen';
import { TournamentSquadScreen } from '../screens/TournamentSquadScreen';
import { FixtureListScreen } from '../screens/FixtureListScreen';
import { FixtureDetailsScreen } from '../screens/FixtureDetailsScreen';
import { PlayingXISelectionScreen } from '../screens/PlayingXISelectionScreen';
import { TossSelectionScreen } from '../screens/TossSelectionScreen';
import { LiveScoringScreen } from '../screens/LiveScoringScreen';
import { LiveScorecardScreen } from '../screens/LiveScorecardScreen';
import { FullMatchScorecardScreen } from '../screens/FullMatchScorecardScreen';
import { PointsTableScreen } from '../screens/PointsTableScreen';
import { PlayerLeaderboardScreen } from '../screens/PlayerLeaderboardScreen';
import { SemiFinalScreen } from '../screens/SemiFinalScreen';
import { FinalScreen } from '../screens/FinalScreen';
import { WinnerAnnouncementScreen } from '../screens/WinnerAnnouncementScreen';
import { MatchHistoryScreen } from '../screens/MatchHistoryScreen';
import { NotificationsScreen } from '../screens/NotificationsScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { AdminUsersScreen } from '../screens/AdminUsersScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

const CricMateNavTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: Colors.electricBlue,
    background: Colors.bgPrimary,
    card: Colors.bgSecondary,
    text: Colors.textPrimary,
    border: Colors.border,
  },
};

const MainTabs: React.FC = () => (
  <Tab.Navigator
    screenOptions={{
      headerStyle: { backgroundColor: Colors.bgSecondary },
      headerTintColor: Colors.textPrimary,
      tabBarStyle: { backgroundColor: Colors.bgSecondary, borderTopColor: Colors.border },
      tabBarActiveTintColor: Colors.cricketGreen,
      tabBarInactiveTintColor: Colors.textMuted,
    }}
  >
    <Tab.Screen
      name="HomeTab"
      component={HomeDashboardScreen}
      options={{
        title: 'CricMate',
        tabBarLabel: 'Home',
        tabBarIcon: ({ color }) => <Text style={{ color, fontWeight: '800' }}>🏏</Text>,
      }}
    />
    <Tab.Screen
      name="TeamsTab"
      component={TeamListScreen}
      options={{
        title: 'Teams',
        tabBarLabel: 'Teams',
        tabBarIcon: ({ color }) => <Text style={{ color, fontWeight: '800' }}>👥</Text>,
      }}
    />
    <Tab.Screen
      name="TournamentsTab"
      component={TournamentListScreen}
      options={{
        title: 'Tournaments',
        tabBarLabel: 'Tournaments',
        tabBarIcon: ({ color }) => <Text style={{ color, fontWeight: '800' }}>🏆</Text>,
      }}
    />
    <Tab.Screen
      name="HistoryTab"
      component={MatchHistoryScreen}
      options={{
        title: 'Match History',
        tabBarLabel: 'History',
        tabBarIcon: ({ color }) => <Text style={{ color, fontWeight: '800' }}>📜</Text>,
      }}
    />
    <Tab.Screen
      name="ProfileTab"
      component={UserProfileScreen}
      options={{
        title: 'Profile',
        tabBarLabel: 'Profile',
        tabBarIcon: ({ color }) => <Text style={{ color, fontWeight: '800' }}>⚙️</Text>,
      }}
    />
  </Tab.Navigator>
);

export const AppNavigator: React.FC = () => {
  const initialized = useAuthStore((s) => s.initialized);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  return (
    <NavigationContainer theme={CricMateNavTheme}>
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: Colors.bgSecondary },
          headerTintColor: Colors.textPrimary,
          contentStyle: { backgroundColor: Colors.bgPrimary },
        }}
      >
        {!initialized ? (
          <Stack.Screen name="Splash" component={SplashScreen} options={{ headerShown: false }} />
        ) : !isAuthenticated ? (
          <>
            <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
            <Stack.Screen name="Register" component={RegisterScreen} options={{ title: 'Create Account' }} />
            <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} options={{ title: 'Reset Password' }} />
            <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: 'Server Settings' }} />
          </>
        ) : (
          <>
            <Stack.Screen name="MainTabs" component={MainTabs} options={{ headerShown: false }} />
            <Stack.Screen name="UserProfile" component={UserProfileScreen} options={{ title: 'My Profile' }} />
            <Stack.Screen name="CreateTeam" component={CreateTeamScreen} options={{ title: 'Create Team' }} />
            <Stack.Screen name="TeamList" component={TeamListScreen} options={{ title: 'Teams' }} />
            <Stack.Screen name="TeamDetails" component={TeamDetailsScreen} options={{ title: 'Team Details' }} />
            <Stack.Screen name="AddPlayer" component={AddPlayerScreen} options={{ title: 'Add Player' }} />
            <Stack.Screen name="EditPlayer" component={EditPlayerScreen} options={{ title: 'Edit Player' }} />
            <Stack.Screen name="PlayerProfile" component={PlayerProfileScreen} options={{ title: 'Player Profile' }} />
            <Stack.Screen name="CreateTournament" component={CreateTournamentScreen} options={{ title: 'Create Tournament' }} />
            <Stack.Screen name="TournamentList" component={TournamentListScreen} options={{ title: 'Tournaments' }} />
            <Stack.Screen name="TournamentDetails" component={TournamentDetailsScreen} options={{ title: 'Tournament' }} />
            <Stack.Screen name="RegisterTeam" component={RegisterTeamScreen} options={{ title: 'Register Team' }} />
            <Stack.Screen name="RegisteredTeams" component={RegisteredTeamsScreen} options={{ title: 'Registered Teams' }} />
            <Stack.Screen name="TournamentSquad" component={TournamentSquadScreen} options={{ title: 'Tournament Squad' }} />
            <Stack.Screen name="FixtureList" component={FixtureListScreen} options={{ title: 'Fixtures' }} />
            <Stack.Screen name="FixtureDetails" component={FixtureDetailsScreen} options={{ title: 'Match Center' }} />
            <Stack.Screen name="PlayingXISelection" component={PlayingXISelectionScreen} options={{ title: 'Playing XI' }} />
            <Stack.Screen name="TossSelection" component={TossSelectionScreen} options={{ title: 'Toss Selection' }} />
            <Stack.Screen name="LiveScoring" component={LiveScoringScreen} options={{ title: 'Live Scoring' }} />
            <Stack.Screen name="LiveScorecard" component={LiveScorecardScreen} options={{ title: 'Live Scorecard' }} />
            <Stack.Screen name="FullMatchScorecard" component={FullMatchScorecardScreen} options={{ title: 'Full Scorecard' }} />
            <Stack.Screen name="PointsTable" component={PointsTableScreen} options={{ title: 'Points Table' }} />
            <Stack.Screen name="PlayerLeaderboard" component={PlayerLeaderboardScreen} options={{ title: 'Leaderboard' }} />
            <Stack.Screen name="SemiFinal" component={SemiFinalScreen} options={{ title: 'Semi-Finals' }} />
            <Stack.Screen name="Final" component={FinalScreen} options={{ title: 'Final' }} />
            <Stack.Screen name="WinnerAnnouncement" component={WinnerAnnouncementScreen} options={{ title: 'Champions' }} />
            <Stack.Screen name="MatchHistory" component={MatchHistoryScreen} options={{ title: 'Match History' }} />
            <Stack.Screen name="Notifications" component={NotificationsScreen} options={{ title: 'Notifications' }} />
            <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: 'Settings' }} />
            <Stack.Screen name="AdminUsers" component={AdminUsersScreen} options={{ title: 'Admin User Roles' }} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};
