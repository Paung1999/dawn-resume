import { base64ToBytes, bytesToBase64 } from "./bytes";

it("turns bytes into base64 and back, including data larger than one piece", () => {
  const bytes = Uint8Array.from({ length: 20_000 }, (_, index) => index % 256);
  expect(base64ToBytes(bytesToBase64(bytes))).toEqual(bytes);
  expect(base64ToBytes("data:image/jpeg;base64,/9g=")).toEqual(Uint8Array.from([0xff, 0xd8]));
});
