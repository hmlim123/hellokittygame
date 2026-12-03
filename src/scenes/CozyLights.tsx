/** One warm studio palette for Kitty, her room, the adventure and keepsake photos. */
export const COZY_EXPOSURE = 1.1;
export const WORLD_COLORS = {
  village: "#e3e8d5",
  garden: "#eee0ef",
  glade: "#e8dfec",
} as const;
export function CozyLights({
  evening = false,
  rainy = false,
  night = false,
  ambientScale = 1,
}: {
  evening?: boolean;
  rainy?: boolean;
  night?: boolean;
  ambientScale?: number;
}) {
  return (
    <>
      <hemisphereLight
        args={[
          night ? "#bbcbff" : rainy ? "#fff0df" : "#fff6ee",
          night ? "#685c83" : evening ? "#b9a5c6" : "#b9acb1",
          (night ? 1.35 : rainy ? 2.7 : evening ? 2.25 : 2.5) * ambientScale,
        ]}
      />
      <directionalLight
        position={[-3, 9, 6]}
        color={night ? "#a8baff" : "#fff1d5"}
        intensity={(night ? 0.66 : 2) * ambientScale}
      />
      <directionalLight
        position={[5, 3, 0]}
        color={night ? "#cfacdb" : "#f6d4e3"}
        intensity={(night ? 0.32 : 0.55) * ambientScale}
      />
    </>
  );
}
