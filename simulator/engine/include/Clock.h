#pragma once

#include <chrono>

namespace vrs {

class Clock {
public:
    Clock();
    
    void Start();
    void Stop();
    void Reset();
    
    // Get simulation time in nanoseconds
    uint64_t GetTimeNs() const;
    
    // Get simulation time in seconds as float
    float GetTimeSeconds() const;
    
    // Advance simulation time by delta
    void Advance(std::chrono::nanoseconds delta);
    
    // Get delta time since last frame
    std::chrono::nanoseconds GetDelta();
    
    bool IsRunning() const { return running_; }

private:
    std::chrono::steady_clock::time_point start_time_;
    std::chrono::nanoseconds sim_time_{0};
    std::chrono::nanoseconds last_frame_time_{0};
    bool running_ = false;
};

} // namespace vrs
