import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../context/ThemeContext';
import { ScreenState } from '../components/ScreenState';
import { QuickAddFab } from '../components/QuickAddFab';
import { LoginScreen } from '../screens/LoginScreen';
import { RegisterScreen } from '../screens/RegisterScreen';
import { DashboardScreen } from '../screens/DashboardScreen';
import { LedgerScreen } from '../screens/LedgerScreen';
import { TransactionsScreen } from '../screens/TransactionsScreen';
import { ReportsScreen } from '../screens/ReportsScreen';
import { SettingsScreen } from '../screens/SettingsScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const TAB_ICONS = {
  Dashboard: { focused: 'view-dashboard', unfocused: 'view-dashboard-outline' },
  Ledger: { focused: 'wallet', unfocused: 'wallet-outline' },
  Transactions: { focused: 'swap-horizontal-bold', unfocused: 'swap-horizontal' },
  Reports: { focused: 'chart-box', unfocused: 'chart-box-outline' },
  Settings: { focused: 'cog', unfocused: 'cog-outline' },
};

function MainTabs({ navigation }) {
  const { paperTheme, isDark } = useAppTheme();

  return (
    <View style={styles.flex}>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          headerShown: true,
          tabBarActiveTintColor: paperTheme.colors.primary,
          tabBarInactiveTintColor: isDark ? '#94a3b8' : '#64748b',
          tabBarIcon: ({ focused, color, size }) => {
            const pair = TAB_ICONS[route.name] || {
              focused: 'circle',
              unfocused: 'circle-outline',
            };
            const iconName = focused ? pair.focused : pair.unfocused;
            return <MaterialCommunityIcons name={iconName} size={size} color={color} />;
          },
        })}
      >
        <Tab.Screen name="Dashboard" component={DashboardScreen} />
        <Tab.Screen name="Ledger" component={LedgerScreen} options={{ title: 'Accounts' }} />
        <Tab.Screen name="Transactions" component={TransactionsScreen} />
        <Tab.Screen name="Reports" component={ReportsScreen} />
        <Tab.Screen name="Settings" component={SettingsScreen} />
      </Tab.Navigator>

      <QuickAddFab
        onSelectAction={(actionType) => {
          navigation.navigate('Main', {
            screen: 'Ledger',
            params: { initialTab: actionType, openAdd: true },
          });
        }}
      />
    </View>
  );
}

export function AppNavigator() {
  const { isAuthenticated, loading } = useAuth();
  const { isDark, paperTheme } = useAppTheme();

  const baseNavTheme = isDark ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...baseNavTheme,
    colors: {
      ...baseNavTheme.colors,
      primary: paperTheme.colors.primary,
      background: paperTheme.colors.background,
      card: paperTheme.colors.surface,
      text: paperTheme.colors.onSurface,
      border: paperTheme.colors.outlineVariant,
    },
  };

  if (loading) {
    return <ScreenState type="loading" title="Restoring your Munsi session..." />;
  }

  return (
    <NavigationContainer theme={navigationTheme}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {isAuthenticated ? (
          <Stack.Screen name="Main" component={MainTabs} />
        ) : (
          <>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="Register" component={RegisterScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
});
