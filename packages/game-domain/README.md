# `@longzhong/game-domain`

纯确定性游戏规则包。它只依赖`@longzhong/contracts`，不读取浏览器、网络、文件系统、真实时间、随机数或AI。

当前实现覆盖首个纵向切片的29个内容动作：第三幕递书、匿名相见与复命，第四幕阶前行动、评价回收和封缄手卷的接卷—复述—交接，并包含三个可保存呈现节点的显式继续动作。显示文本和呈现清单仍由`@longzhong/chapter-content`拥有。

重复`CommandId`视为对既有结果的幂等确认：返回`accepted: true`、原状态、空事件和空`aiCue`。新命令重放已消费`ActionId`或提交不符合当前场景的动作则返回`accepted: false`且不改变状态。
