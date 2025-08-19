module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: [
      // only keep what you actually need
      'react-native-reanimated/plugin' // must be last
    ],
  };
};
