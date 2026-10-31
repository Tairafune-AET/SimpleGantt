/** 開発ビルドのときだけ true（scripts/build-electron.mjs の define）。本番ビルドでは false に置き換わり、その枝は消える */
declare const __DEV__: boolean;
