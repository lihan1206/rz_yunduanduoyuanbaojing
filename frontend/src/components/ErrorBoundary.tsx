import React from "react";
import { Button, Result } from "antd";

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error("页面渲染错误", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <Result
          status="error"
          title="页面发生异常"
          subTitle="请刷新页面重试，或稍后重新进入系统。"
          extra={
            <Button type="primary" onClick={() => window.location.reload()}>
              重新加载
            </Button>
          }
        />
      );
    }

    return this.props.children;
  }
}

