import { Image, type ImageStyle, type StyleProp } from "react-native";

const LOGO = require("../../assets/dawn-logo.png");
const ASPECT_RATIO = 1771 / 444;

/** The full dawn logo. Its letters are white, so use it on dark backgrounds only (see docs/brand/BRAND.md). */
export function DawnLogo({ width, style }: { width: number; style?: StyleProp<ImageStyle> }) {
  return (
    <Image
      source={LOGO}
      accessibilityRole="image"
      accessibilityLabel="dawn"
      style={[{ width, height: width / ASPECT_RATIO }, style]}
      resizeMode="contain"
    />
  );
}
