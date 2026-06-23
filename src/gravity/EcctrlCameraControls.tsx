import * as THREE from "three";
import { CameraControlsImpl } from "@react-three/drei";
import React, { forwardRef } from "react";
import { CameraControls, type CameraControlsProps } from "@react-three/drei";
import type { FwdRef } from "../shared/types";

class CamCtrlExt extends CameraControlsImpl {
  declare private _oldUp: THREE.Vector3;
  declare private _newUp: THREE.Vector3;
  declare private _px: THREE.Vector3;
  declare private _py: THREE.Vector3;
  declare private _pz: THREE.Vector3;
  declare private _rz: THREE.Quaternion;
  declare private _rx: THREE.Quaternion;

  constructor(cam: THREE.PerspectiveCamera | THREE.OrthographicCamera, el?: HTMLElement) {
    super(cam, el);
    this._oldUp = new THREE.Vector3(0, 1, 0);
    this._newUp = new THREE.Vector3(0, 1, 0);
    this._px = new THREE.Vector3();
    this._py = new THREE.Vector3();
    this._pz = new THREE.Vector3();
    this._rz = new THREE.Quaternion();
    this._rx = new THREE.Quaternion();
  }

  setUp(v: THREE.Vector3) {
    this._newUp.copy(v).normalize();
    const a = this._newUp.angleTo(this._oldUp);
    if (a > 0) {
      this._py.copy(this._oldUp);
      this._px.crossVectors(this._newUp, this._oldUp).normalize();
      this._pz.crossVectors(this._px, this._py).normalize();
      const u = Math.PI / 2 - this._newUp.angleTo(this._px);
      const f = Math.PI / 2 - this._newUp.angleTo(this._pz);
      this._rz.setFromAxisAngle(this._pz, u);
      this._rx.setFromAxisAngle(this._px, f);
      this._yAxisUpSpaceInverse.premultiply(this._rz).premultiply(this._rx);
      this._yAxisUpSpace.copy(this._yAxisUpSpaceInverse).invert();
      this._oldUp.copy(this._newUp);
    }
  }
}

export const CamControls: FwdRef<CameraControlsProps, CamCtrlExt> =
  /* @__PURE__ */ forwardRef<CamCtrlExt, CameraControlsProps>((props, ref) => (
    <CameraControls {...props} ref={ref} impl={CamCtrlExt} />
  ));

export type CamHandle = CamCtrlExt;
