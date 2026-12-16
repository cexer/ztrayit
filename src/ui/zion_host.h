#pragma once

#include "json_utils.h"
#include <functional>
#include <memory>

// Tray-specific policy and business bridge for the ZionJS window.
class ZionHost
{
public:
    using Dispatch = std::function<bool(const ZString&, ZJsonHandle, ZJsonOwned*)>;
    ZionHost();
    ~ZionHost();
    bool create(Dispatch dispatch, std::function<void()> close);
    HWND hwnd() const;
    void show(bool visible);
    void push(const char* name, const std::string& json);
    void probe();
    bool ready() const;
    bool busy() const;
private:
    struct State;
    std::unique_ptr<State> s;
};
