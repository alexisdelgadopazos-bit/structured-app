import { Tabs } from 'expo-router';

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: '#1F5E3B', headerTintColor: '#1F5E3B' }}>
      <Tabs.Screen name="index" options={{ title: 'Feed' }} />
      <Tabs.Screen name="record" options={{ title: 'Grabar' }} />
      <Tabs.Screen name="profile" options={{ title: 'Mi perfil' }} />
    </Tabs>
  );
}
