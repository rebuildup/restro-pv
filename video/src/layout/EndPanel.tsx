import React from "react";

// Issue #44: Cut E prohibits URL text, Web badges/buttons, and decorative
// rules in the left column, and requires E2 (B40-43) to return to
// samune-v1-master.png's reference geometry so f479 matches f000 (diffPixels=0).
// EndCopy therefore renders nothing during Cut E; E1 sales messaging belongs
// exclusively to real Restro decomposed stroke geometry on the right stage.
export const EndCopy: React.FC<{ t: number }> = () => null;
