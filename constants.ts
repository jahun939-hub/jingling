export const SKILL_ANIMATION_CODE = `import { _decorator, Component, Animation, AnimationClip, SpriteFrame, Sprite, math } from 'cc';
const { ccclass, property } = _decorator;

/**
 * 通用动画组件 (SkillAnimation)
 * 功能：
 * 1. 接收16帧（或任意数量）精灵帧数组
 * 2. 自动生成 AnimationClip 并播放
 * 3. 支持倍速、循环、暂停/恢复
 */
@ccclass('SkillAnimation')
export class SkillAnimation extends Component {

    @property([SpriteFrame])
    spriteFrames: SpriteFrame[] = []; // 16帧精灵图数组

    @property
    playOnLoad: boolean = false; // 是否自动播放

    @property
    fps: number = 24; // 默认帧率

    @property
    animationName: string = 'skill_anim'; // 动画名称

    private _animation: Animation = null!;
    private _sprite: Sprite = null!;
    private _speed: number = 1.0;

    onLoad() {
        // 1. 获取或添加必要的组件
        this._sprite = this.getComponent(Sprite) || this.addComponent(Sprite);
        this._animation = this.getComponent(Animation) || this.addComponent(Animation);

        // 2. 如果配置了自动播放，则立即初始化并播放
        if (this.playOnLoad && this.spriteFrames.length > 0) {
            this.playAnimation(this.animationName, false); // 默认不循环
        }
    }

    /**
     * 播放动画
     * @param name 动画名称
     * @param loop 是否循环
     * @param speed 播放速度倍率 (默认 1.0)
     */
    public playAnimation(name: string = 'skill_anim', loop: boolean = false, speed: number = 1.0) {
        if (this.spriteFrames.length === 0) {
            console.warn('[SkillAnimation] No sprite frames assigned!');
            return;
        }

        // 创建 AnimationClip
        const clip = AnimationClip.createWithSpriteFrames(this.spriteFrames, this.fps);
        clip.name = name;
        
        // 设置循环模式
        clip.wrapMode = loop ? AnimationClip.WrapMode.Loop : AnimationClip.WrapMode.Normal;

        // 清理旧的动画状态 (可选)
        if (this._animation.getState(name)) {
            this._animation.removeState(name);
        }

        // 添加并播放
        this._animation.addClip(clip);
        this._animation.play(name);

        // 设置速度
        this.setSpeed(speed);
    }

    /**
     * 设置播放速度
     * @param speed 倍率 (如 1.2)
     */
    public setSpeed(speed: number) {
        this._speed = speed;
        // 获取当前播放状态并设置倍速
        const state = this._animation.getState(this.animationName);
        if (state) {
            state.speed = this._speed;
        }
    }

    /**
     * 暂停动画
     */
    public pause() {
        this._animation.pause();
    }

    /**
     * 恢复动画
     */
    public resume() {
        this._animation.resume();
    }

    /**
     * 停止动画
     */
    public stop() {
        this._animation.stop();
    }
}`;

export const USAGE_EXAMPLE_CODE = `import { _decorator, Component, Input, input, KeyCode, SpriteFrame, resources, Sprite, Node } from 'cc';
import { SkillAnimation } from './SkillAnimation';
const { ccclass, property } = _decorator;

/**
 * 示例：如何在场景中使用 SkillAnimation
 */
@ccclass('GameController')
export class GameController extends Component {

    @property(Node)
    playerNode: Node = null!;

    // 可以在编辑器中拖入16张图，或者通过代码加载
    @property([SpriteFrame])
    appleFrames: SpriteFrame[] = []; 

    start() {
        // 注册按键事件用于测试
        input.on(Input.EventType.KEY_DOWN, this.onKeyDown, this);
        
        // 示例：动态挂载组件并播放
        this.setupPlayerAnimation();
    }

    onDestroy() {
        input.off(Input.EventType.KEY_DOWN, this.onKeyDown, this);
    }

    setupPlayerAnimation() {
        // 1. 确保节点有 SkillAnimation 组件
        let animComp = this.playerNode.getComponent(SkillAnimation);
        if (!animComp) {
            animComp = this.playerNode.addComponent(SkillAnimation);
        }

        // 2. 传入精灵帧数据 (假设已经通过编辑器拖拽赋值或 resources.load 加载好了)
        animComp.spriteFrames = this.appleFrames;
        
        // 3. 设置基础帧率
        animComp.fps = 24;
    }

    onKeyDown(event: EventKeyboard) {
        const animComp = this.playerNode.getComponent(SkillAnimation);
        if (!animComp) return;

        switch(event.keyCode) {
            case KeyCode.SPACE:
                console.log('触发普通攻击: 1.0倍速');
                animComp.playAnimation('attack', false, 1.0);
                break;
            
            case KeyCode.KEY_F:
                console.log('触发暴击: 1.5倍速 (增强打击感)');
                animComp.playAnimation('crit_attack', false, 1.5);
                break;

            case KeyCode.KEY_L:
                console.log('触发循环展示');
                animComp.playAnimation('loop_show', true, 1.0);
                break;
        }
    }
}
/*
 * 使用步骤:
 * 1. 创建一个空节点或Sprite节点命名为 "Player"
 * 2. 创建一个脚本 GameController.ts 并挂载到 Canvas 或管理器节点
 * 3. 将 Player 节点拖入 GameController 的 playerNode 属性
 * 4. 将切好的16帧图片拖入 appleFrames 数组
 * 5. 运行游戏，按 SPACE (普通), F (快速), L (循环)
 */`;