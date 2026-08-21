# log-stats 容器化镜像
# 项目零第三方运行时依赖, 单阶段镜像即可; 以非 root 用户运行保证安全
FROM node:22-alpine

WORKDIR /app

# 复制运行所需文件 (node_modules 不存在, 无需 npm install)
COPY package.json ./
COPY src ./src

# 创建非 root 运行用户
RUN addgroup -S app && adduser -S app -G app \
    && chown -R app:app /app

USER app

# 容器默认入口即 CLI; 日志文件通过 -v 挂载卷传入
ENTRYPOINT ["node", "src/cli.js"]
CMD ["--help"]
