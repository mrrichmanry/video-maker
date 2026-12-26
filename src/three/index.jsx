import React from "react";
import {Composition, registerRoot} from "remotion";
import {Test3D} from "./Test3D";
const Root = () => <><Composition id="Test3D" component={Test3D} durationInFrames={120} fps={30} width={1920} height={1080} /></>;
registerRoot(Root);
