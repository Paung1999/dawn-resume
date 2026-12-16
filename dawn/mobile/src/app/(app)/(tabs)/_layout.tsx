import Feather from "@expo/vector-icons/Feather";
import { Tabs } from "expo-router";
import type { ComponentProps } from "react";
import type { ColorValue } from "react-native";
import { fonts, useTheme } from "@/theme";

type IconName = ComponentProps<typeof Feather>["name"];

function tabIcon(name: IconName) {
  // The tab bar always passes a color string here.
  return ({ color, size }: { color: ColorValue; size: number }) => <Feather name={name} size={size - 2} color={color as string} />;
}

export default function TabsLayout() {
  const { colors } = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        // Otherwise Android lifts the tab bar on top of the keyboard, covering the form.
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.mutedForeground,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 11 }
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Home", tabBarAccessibilityLabel: "Home", tabBarIcon: tabIcon("home") }} />
      <Tabs.Screen name="resumes" options={{ title: "Resumes", tabBarAccessibilityLabel: "Resumes", tabBarIcon: tabIcon("file-text") }} />
      <Tabs.Screen name="applications" options={{ title: "Applications", tabBarAccessibilityLabel: "Applications", tabBarIcon: tabIcon("briefcase") }} />
      <Tabs.Screen name="checks" options={{ title: "Checks", tabBarAccessibilityLabel: "Checks", tabBarIcon: tabIcon("activity") }} />
      <Tabs.Screen name="settings" options={{ title: "Settings", tabBarAccessibilityLabel: "Settings", tabBarIcon: tabIcon("settings") }} />
    </Tabs>
  );
}
