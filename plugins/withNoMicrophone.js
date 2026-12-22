// 이 앱은 마이크를 사용하지 않는다. expo-camera 플러그인이 기본으로 넣는
// NSMicrophoneUsageDescription을 제거해 스토어 심사 시 불필요한 권한 설명이 남지 않게 한다.
const { withInfoPlist } = require('expo/config-plugins');

module.exports = function withNoMicrophone(config) {
  return withInfoPlist(config, (cfg) => {
    delete cfg.modResults.NSMicrophoneUsageDescription;
    return cfg;
  });
};
