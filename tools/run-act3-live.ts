import { runCampaignLiveCli } from './run-campaign-live';

process.stderr.write(
  'dev:act3-live 已兼容转接到六幕启动器；以后请使用 npm run dev:campaign-live。\n',
);
runCampaignLiveCli(process.argv.slice(2));
