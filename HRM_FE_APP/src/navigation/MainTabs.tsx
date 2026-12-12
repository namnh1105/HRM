import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import {
  Dashboard,
  LeaveRequest,
  Attendance,
  Notifications,
  Profile,
  Salary,
  EmployeeList,
  Reports,
} from '../screens';
import BottomNavbar from '../components/BottomNavbar';
import { useRole } from '../hooks/useRole';

const Tab = createBottomTabNavigator();

const MainTabs: React.FC = () => {
  const { isManager } = useRole();


  return (
    <Tab.Navigator
      tabBar={(props) => <BottomNavbar {...props} />}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tab.Screen name="Dashboard" component={Dashboard} />
      
      {isManager ? (
        <>
          <Tab.Screen name="Employees" component={EmployeeList} /> 
        </>
      ) : (
        <Tab.Screen name="LeaveRequest" component={LeaveRequest} />
      )}

      <Tab.Screen name="Attendance" component={Attendance} />
      <Tab.Screen name="Notifications" component={Notifications} />
      <Tab.Screen name="Profile" component={Profile} />
    </Tab.Navigator>
  );
};

export default MainTabs;